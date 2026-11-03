using System.Linq.Expressions;
using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Library.Api.Services;

public class UserService(LibraryDbContext db, TimeProvider time) : IUserService
{
    private static readonly Expression<Func<User, UserDto>> _toDto = u => new UserDto(u.Id, u.Email, u.DisplayName, u.Role);

    public async Task<UserDto> GetOrCreateAsync(string externalId, string email, string displayName, CancellationToken ct)
    {
        var existing = await FindAsync(externalId, ct);
        if (existing is not null)
        {
            return existing;
        }

        db.Users.Add(new User { ExternalId = externalId, Email = email, DisplayName = displayName, CreatedAt = time.GetUtcNow() });
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            // A parallel first request created the same profile; the unique index on ExternalId picked the winner.
            db.ChangeTracker.Clear();
        }

        return (await FindAsync(externalId, ct))!;
    }

    public Task<UserDto> GetMeAsync(Guid userId, CancellationToken ct) =>
        db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(_toDto)
            .SingleAsync(ct);

    public Task<PagedResultDto<UserDto>> ListAsync(UserQuery query, CancellationToken ct)
    {
        var users = db.Users.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var pattern = SearchPattern.Contains(query.Search.Trim());
            users = users.Where(u => EF.Functions.ILike(u.DisplayName, pattern) || EF.Functions.ILike(u.Email, pattern));
        }

        return users
            .OrderBy(u => u.DisplayName).ThenBy(u => u.Id)
            .Select(_toDto)
            .ToPageAsync(query, ct);
    }

    public async Task<Result> UpdateRoleAsync(Guid userId, UserRole role, Guid actingUserId, CancellationToken ct)
    {
        // An admin can't demote themself, so the last admin can't lock everyone out by mistake.
        // (Two admins demoting each other at the same moment is not guarded; the deploy-step SQL restores an admin.)
        if (userId == actingUserId)
        {
            return new ServiceError(ErrorKind.Conflict, MessageKeys.CannotChangeOwnRole);
        }

        var user = await db.Users.SingleOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null)
        {
            return new ServiceError(ErrorKind.NotFound, MessageKeys.UserNotFound);
        }

        user.Role = role;
        await db.SaveChangesAsync(ct);
        return Result.Success;
    }

    private Task<UserDto?> FindAsync(string externalId, CancellationToken ct) =>
        db.Users.AsNoTracking()
            .Where(u => u.ExternalId == externalId)
            .Select(_toDto)
            .SingleOrDefaultAsync(ct);
}
