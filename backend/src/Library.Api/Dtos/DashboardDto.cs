namespace Library.Api.Dtos;

// Everything the home page shows in one request. Library is null for readers.
public record DashboardDto(
    int BorrowedCount,
    int DueSoonCount,
    int OverdueCount,
    int ReadThisYear,
    // Returns from 1 January to this date last year, so early in the year the comparison is fair.
    int ReadLastYearToDate,
    UrgentLoanDto? MostUrgentLoan,
    List<MonthCountDto> BooksPerMonth,
    List<CategoryCountDto> TopCategories,
    LibraryStatsDto? Library);

// DaysLeft counts Vilnius calendar days, so it is negative once overdue by a day or more.
public record UrgentLoanDto(int BookId, string Title, DateTimeOffset DueAt, int DaysLeft, bool IsOverdue);

public record MonthCountDto(DateOnly Month, int Count);

public record CategoryCountDto(string NameLt, string NameEn, int Count);

public record LibraryStatsDto(int ActiveLoans, int Overdue, int PendingReturns, int ReservationsWaiting);
