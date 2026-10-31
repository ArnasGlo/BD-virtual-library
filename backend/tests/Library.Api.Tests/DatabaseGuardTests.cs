using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Library.Api.Tests;

// The DB constraints that back up the service rules; each test rolls back so the seed data stays as it was.
[Collection(ApiCollection.Name)]
public class DatabaseGuardTests(LibraryApiFactory factory)
{
    [Fact]
    public async Task SecondOpenLoanForSameCopy_IsRejected()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var copy = await db.Copies.FirstAsync(c => c.State == CopyState.Available);
        var user = await db.Users.FirstAsync();

        db.Loans.Add(NewLoan(copy.Id, user.Id));
        await db.SaveChangesAsync();
        db.Loans.Add(NewLoan(copy.Id, user.Id));

        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
    }

    [Fact]
    public async Task SecondVoteInSameRound_IsRejected()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var existing = await db.Votes.FirstAsync();

        db.Votes.Add(new Vote
        {
            RoundId = existing.RoundId,
            UserId = existing.UserId,
            WishlistItemId = existing.WishlistItemId,
            CastAt = DateTimeOffset.UtcNow,
        });

        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
    }

    [Fact]
    public async Task DuplicateCopyCode_IsRejected()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var existing = await db.Copies.FirstAsync();

        db.Copies.Add(new Copy { Code = existing.Code, BookId = existing.BookId, BranchId = existing.BranchId });

        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
    }

    [Fact]
    public async Task ConcurrentCopyUpdates_SecondOneLoses()
    {
        int copyId;
        using (var setupScope = factory.Services.CreateScope())
        {
            var setupDb = setupScope.ServiceProvider.GetRequiredService<LibraryDbContext>();
            var template = await setupDb.Copies.FirstAsync();
            var copy = new Copy { Code = CopyCodeGenerator.NewCode(), BookId = template.BookId, BranchId = template.BranchId };
            setupDb.Copies.Add(copy);
            await setupDb.SaveChangesAsync();
            copyId = copy.Id;
        }

        using var scopeA = factory.Services.CreateScope();
        using var scopeB = factory.Services.CreateScope();
        var dbA = scopeA.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var dbB = scopeB.ServiceProvider.GetRequiredService<LibraryDbContext>();
        var copyA = await dbA.Copies.SingleAsync(c => c.Id == copyId);
        var copyB = await dbB.Copies.SingleAsync(c => c.Id == copyId);

        copyA.State = CopyState.Borrowed;
        await dbA.SaveChangesAsync();
        copyB.State = CopyState.Reserved;

        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => dbB.SaveChangesAsync());
    }

    private static Loan NewLoan(int copyId, Guid userId) => new()
    {
        CopyId = copyId,
        UserId = userId,
        BorrowedAt = DateTimeOffset.UtcNow,
        DueAt = DateTimeOffset.UtcNow.AddDays(30),
    };
}
