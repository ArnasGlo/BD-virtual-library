using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Library.Api.Services;

public class UserService(LibraryDbContext db, TimeProvider time) : IUserService
{
    public async Task<MeDto> GetOrCreateAsync(string externalId, string email, string displayName, CancellationToken ct)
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

    public Task<MeDto> GetMeAsync(Guid userId, CancellationToken ct) =>
        db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new MeDto(u.Id, u.Email, u.DisplayName, u.Role))
            .SingleAsync(ct);

    private Task<MeDto?> FindAsync(string externalId, CancellationToken ct) =>
        db.Users.AsNoTracking()
            .Where(u => u.ExternalId == externalId)
            .Select(u => new MeDto(u.Id, u.Email, u.DisplayName, u.Role))
            .SingleOrDefaultAsync(ct);
}
