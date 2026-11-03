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
    [Theory]
    [InlineData(LoanStatus.Active)]
    [InlineData(LoanStatus.ReturnPending)]
    public async Task NewLoan_WhileCopyHasOpenLoan_IsRejected(LoanStatus openStatus)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var copy = await db.Copies.FirstAsync(c => c.State == CopyState.Available);
        var user = await db.Users.FirstAsync();

        db.Loans.Add(NewLoan(copy.Id, user.Id, openStatus));
        await db.SaveChangesAsync();
        db.Loans.Add(NewLoan(copy.Id, user.Id, LoanStatus.Active));

        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
    }

    [Fact]
    public async Task NewLoan_AfterClosedLoan_IsAllowed()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var copy = await db.Copies.FirstAsync(c => c.State == CopyState.Available);
        var user = await db.Users.FirstAsync();

        db.Loans.Add(NewLoan(copy.Id, user.Id, LoanStatus.Closed));
        db.Loans.Add(NewLoan(copy.Id, user.Id, LoanStatus.Active));

        Assert.Equal(2, await db.SaveChangesAsync());
    }

    [Fact]
    public async Task SecondActiveReservationForSameCopy_IsRejected()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var existing = await db.Reservations.FirstAsync(r => r.Status == ReservationStatus.Active);

        db.Reservations.Add(new Reservation
        {
            CopyId = existing.CopyId,
            UserId = existing.UserId,
            CreatedAt = DateTimeOffset.UtcNow,
            ExpiresAt = DateTimeOffset.UtcNow.AddDays(3),
        });

        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
    }

    [Fact]
    public async Task SecondQueueEntryForSameTitle_AtAnotherBranch_IsRejected()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LibraryDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var existing = await db.QueueEntries.FirstAsync();
        var otherBranch = await db.Branches.FirstAsync(b => b.Id != existing.BranchId);

        db.QueueEntries.Add(new QueueEntry
        {
            BookId = existing.BookId,
            BranchId = otherBranch.Id,
            UserId = existing.UserId,
            CreatedAt = DateTimeOffset.UtcNow,
        });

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

        // Two contexts can't share one transaction, so remove the test copy by hand.
        dbA.Copies.Remove(copyA);
        await dbA.SaveChangesAsync();
    }

    private static Loan NewLoan(int copyId, Guid userId, LoanStatus status) => new()
    {
        CopyId = copyId,
        UserId = userId,
        Status = status,
        BorrowedAt = DateTimeOffset.UtcNow,
        DueAt = DateTimeOffset.UtcNow.AddDays(30),
    };
}
