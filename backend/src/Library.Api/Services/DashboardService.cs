using Library.Api.Data;
using Library.Api.Data.Models;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Library.Api.Services;

public class DashboardService(LibraryDbContext db, TimeProvider time, IOptions<LibraryOptions> options) : IDashboardService
{
    private const int DueSoonDays = 3;
    private const int MonthsShown = 12;
    private const int TopCategoryCount = 5;

    public async Task<DashboardDto> GetAsync(Guid userId, bool isStaff, CancellationToken ct)
    {
        var now = time.GetUtcNow();
        var zone = TimeZoneInfo.FindSystemTimeZoneById(options.Value.TimeZone);
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now, zone).DateTime);
        var firstMonth = new DateOnly(today.Year, today.Month, 1).AddMonths(1 - MonthsShown);
        var lastYearStart = new DateOnly(today.Year - 1, 1, 1);

        var mine = db.Loans.AsNoTracking().Where(l => l.UserId == userId);

        var active = await mine.Where(l => l.Status == LoanStatus.Active)
            .OrderBy(l => l.DueAt).ThenBy(l => l.Id)
            .Select(l => new { l.Copy.BookId, l.Copy.Book.Title, l.DueAt })
            .ToListAsync(ct);
        int DaysLeft(DateTimeOffset dueAt) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(dueAt, zone).DateTime).DayNumber - today.DayNumber;
        var overdueCount = active.Count(l => l.DueAt < now);
        var dueSoonCount = active.Count(l => l.DueAt >= now && DaysLeft(l.DueAt) <= DueSoonDays);
        var urgent = active.FirstOrDefault() is { } first
            ? new UrgentLoanDto(first.BookId, first.Title, first.DueAt, DaysLeft(first.DueAt), first.DueAt < now)
            : null;

        // A book counts as read once it is handed back, confirmed or not; one declared Lost after a return scan was
        // never on the shelf, so it doesn't count. Months and years follow the Vilnius calendar,
        // so the returns are fetched from the earliest boundary needed and bucketed here.
        var readFrom = StartOf(new[] { firstMonth, lastYearStart }.Min(), zone);
        var returned = (await mine.Where(l => l.ReturnedAt >= readFrom && l.Status != LoanStatus.Lost).Select(l => l.ReturnedAt!.Value).ToListAsync(ct))
            .Select(r => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(r, zone).DateTime))
            .ToList();
        var booksPerMonth = Enumerable.Range(0, MonthsShown)
            .Select(i => firstMonth.AddMonths(i))
            .Select(m => new MonthCountDto(m, returned.Count(r => r.Year == m.Year && r.Month == m.Month)))
            .ToList();

        // What they borrow says more about taste than what they finished, so every loan in the shown months counts.
        var topCategories = await mine.Where(l => l.BorrowedAt >= StartOf(firstMonth, zone))
            .GroupBy(l => new { l.Copy.Book.Category.NameLt, l.Copy.Book.Category.NameEn })
            .OrderByDescending(g => g.Count()).ThenBy(g => g.Key.NameLt)
            .Take(TopCategoryCount)
            .Select(g => new CategoryCountDto(g.Key.NameLt, g.Key.NameEn, g.Count()))
            .ToListAsync(ct);

        return new DashboardDto(
            active.Count,
            dueSoonCount,
            overdueCount,
            returned.Count(r => r.Year == today.Year),
            returned.Count(r => r.Year == today.Year - 1 && r <= today.AddYears(-1)),
            urgent,
            booksPerMonth,
            topCategories,
            isStaff ? await GetLibraryStatsAsync(now, ct) : null);
    }

    private async Task<LibraryStatsDto> GetLibraryStatsAsync(DateTimeOffset now, CancellationToken ct)
    {
        var loans = db.Loans.AsNoTracking();
        return new LibraryStatsDto(
            await loans.CountAsync(l => l.Status == LoanStatus.Active, ct),
            await loans.CountAsync(l => l.Status == LoanStatus.Active && l.DueAt < now, ct),
            await loans.CountAsync(l => l.Status == LoanStatus.ReturnPending, ct),
            await db.Reservations.CountAsync(r => r.Status == ReservationStatus.Active && r.ExpiresAt > now, ct));
    }

    private static DateTimeOffset StartOf(DateOnly day, TimeZoneInfo zone)
    {
        var local = day.ToDateTime(TimeOnly.MinValue);
        return new DateTimeOffset(local, zone.GetUtcOffset(local)).ToUniversalTime();
    }
}
