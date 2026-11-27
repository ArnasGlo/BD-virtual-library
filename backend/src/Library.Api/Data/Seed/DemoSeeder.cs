using System.Text.Json;
using System.Text.Json.Serialization;
using Library.Api.Data.Models;
using Library.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Data.Seed;

// Demo data: real branches and books with copies everywhere, plus (in Development) fake people and a little
// activity so every screen has something to show.
public static class DemoSeeder
{
    // Fixed so every fresh database gets the same number of copies per branch (codes stay random).
    private const int RandomSeed = 2026;
    private const int MaxCopiesPerBranch = 5;

    private static readonly JsonSerializerOptions _jsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    public static async Task SeedAsync(LibraryDbContext db, TimeProvider time, bool withPeople, CancellationToken ct)
    {
        if (await db.Branches.AnyAsync(ct))
        {
            return;
        }

        var random = new Random(RandomSeed);

        var branches = Branches();
        var categories = Categories();
        var books = (await ReadBooksAsync(ct)).Select(b => new Book
        {
            Title = b.Title,
            Author = b.Author,
            Year = b.Year,
            Isbn = b.Isbn,
            Language = b.Language,
            CoverUrl = b.CoverUrl,
            Category = categories[b.Category],
        }).ToList();

        var copies = books
            .SelectMany(book => branches.SelectMany(branch => Enumerable.Range(0, random.Next(MaxCopiesPerBranch + 1))
                .Select(_ => new Copy { Code = CopyCode.NewCode(), Book = book, Branch = branch })))
            .ToList();

        db.AddRange(branches);
        db.AddRange(categories.Values);
        db.AddRange(books);
        db.AddRange(copies);
        if (withPeople)
        {
            AddPeopleAndActivity(db, copies, time.GetUtcNow());
        }

        await db.SaveChangesAsync(ct);
    }

    private static void AddPeopleAndActivity(LibraryDbContext db, List<Copy> copies, DateTimeOffset now)
    {
        var (ieva, mantas, lukas, librarian, admin) = Users(now);

        // A title with a single copy at a branch: Ieva has it, so Lukas waits in that queue.
        var onlyCopy = copies.GroupBy(c => (c.Book, c.Branch)).First(g => g.Count() == 1).Single();

        // Every hold below is on a different title, so nobody breaks the one-hold-per-title rule.
        var usedBooks = new HashSet<Book> { onlyCopy.Book };
        Copy CopyOfAnotherBook()
        {
            var copy = copies.First(c => !usedBooks.Contains(c.Book));
            usedBooks.Add(copy.Book);
            return copy;
        }

        var loans = new List<Loan>
        {
            Borrowed(onlyCopy, ieva, now.AddDays(-10)),
            Overdue(CopyOfAnotherBook(), ieva, now.AddDays(-35)),
            Borrowed(CopyOfAnotherBook(), mantas, now.AddDays(-25)),
            ReturnPending(CopyOfAnotherBook(), mantas, borrowedAt: now.AddDays(-20), returnedAt: now.AddDays(-6)),
            Borrowed(CopyOfAnotherBook(), lukas, now.AddDays(-3)),
        };

        var reservedCopy = CopyOfAnotherBook();
        reservedCopy.State = CopyState.Reserved;
        var reservation = new Reservation
        {
            Copy = reservedCopy,
            User = mantas,
            CreatedAt = now.AddDays(-1),
            ExpiresAt = now.AddDays(2),
        };

        var queueEntry = new QueueEntry { Book = onlyCopy.Book, Branch = onlyCopy.Branch, User = lukas, CreatedAt = now.AddDays(-2) };

        var wishlist = WishlistItems(now);
        // Rounds follow the Vilnius calendar month; votes are minutes old so they fall inside it on any seed date.
        var zone = TimeZoneInfo.FindSystemTimeZoneById("Europe/Vilnius");
        var vilnius = TimeZoneInfo.ConvertTime(now, zone);
        var round = new VotingRound { Month = new DateOnly(vilnius.Year, vilnius.Month, 1) };
        var votes = new List<Vote>
        {
            new() { Round = round, User = ieva, WishlistItem = wishlist[0], CastAt = now.AddMinutes(-4) },
            new() { Round = round, User = mantas, WishlistItem = wishlist[0], CastAt = now.AddMinutes(-3) },
            new() { Round = round, User = lukas, WishlistItem = wishlist[1], CastAt = now.AddMinutes(-2) },
            new() { Round = round, User = librarian, WishlistItem = wishlist[2], CastAt = now.AddMinutes(-1) },
        };

        // Last month's round, closed at midnight when this month began, so the winners list and the staff
        // status flow have something to show. Its winner has already been ordered.
        var monthStart = round.Month.ToDateTime(TimeOnly.MinValue);
        var closedAt = new DateTimeOffset(monthStart, zone.GetUtcOffset(monthStart)).ToUniversalTime();
        var lastWinner = new WishlistItem
        {
            Title = "Atomic Habits",
            Author = "James Clear",
            Status = WishlistStatus.Ordered,
            CreatedAt = now.AddDays(-45),
        };
        var lastRound = new VotingRound { Month = round.Month.AddMonths(-1), ClosedAt = closedAt, WinnerItem = lastWinner };
        votes.AddRange(
        [
            new() { Round = lastRound, User = ieva, WishlistItem = lastWinner, CastAt = closedAt.AddDays(-10) },
            new() { Round = lastRound, User = mantas, WishlistItem = lastWinner, CastAt = closedAt.AddDays(-9) },
            new() { Round = lastRound, User = lukas, WishlistItem = lastWinner, CastAt = closedAt.AddDays(-8) },
            new() { Round = lastRound, User = librarian, WishlistItem = wishlist[1], CastAt = closedAt.AddDays(-7) },
        ]);

        var suggestions = new List<BookSuggestion>
        {
            new()
            {
                User = lukas, Title = "Baltaragio malūnas", Author = "Kazys Boruta",
                Note = "Lietuvių klasika, kurios labai trūksta.", CreatedAt = now.AddDays(-5),
            },
            new() { User = ieva, Title = "Klara and the Sun", Author = "Kazuo Ishiguro", CreatedAt = now.AddDays(-2) },
            new()
            {
                User = mantas, Title = "Tomorrow, and Tomorrow, and Tomorrow", Author = "Gabrielle Zevin",
                Status = SuggestionStatus.AddedToWishlist, WishlistItem = wishlist[4], CreatedAt = now.AddDays(-9),
            },
            new()
            {
                User = lukas, Title = "Haris Poteris ir išminties akmuo", Author = "J. K. Rowling",
                Status = SuggestionStatus.Dismissed, CreatedAt = now.AddDays(-14),
            },
        };

        db.AddRange(ieva, mantas, lukas, librarian, admin);
        db.AddRange(loans);
        db.Add(reservation);
        db.Add(queueEntry);
        db.AddRange(wishlist);
        db.Add(lastWinner);
        db.AddRange(votes);
        db.AddRange(suggestions);
    }

    private static Loan Borrowed(Copy copy, User user, DateTimeOffset borrowedAt)
    {
        copy.State = CopyState.Borrowed;
        return new Loan { Copy = copy, User = user, BorrowedAt = borrowedAt, DueAt = borrowedAt.AddDays(30) };
    }

    private static Loan Overdue(Copy copy, User user, DateTimeOffset borrowedAt)
    {
        var loan = Borrowed(copy, user, borrowedAt);
        copy.State = CopyState.Overdue;
        return loan;
    }

    private static Loan ReturnPending(Copy copy, User user, DateTimeOffset borrowedAt, DateTimeOffset returnedAt)
    {
        var loan = Borrowed(copy, user, borrowedAt);
        copy.State = CopyState.ReturnPending;
        loan.Status = LoanStatus.ReturnPending;
        loan.ReturnedAt = returnedAt;
        return loan;
    }

    private static async Task<List<SeedBook>> ReadBooksAsync(CancellationToken ct)
    {
        await using var stream = typeof(DemoSeeder).Assembly.GetManifestResourceStream("Library.Api.Data.Seed.books.json")
            ?? throw new InvalidOperationException("Embedded books.json is missing.");
        return await JsonSerializer.DeserializeAsync<List<SeedBook>>(stream, _jsonOptions, ct) ?? [];
    }

    private static List<Branch> Branches() =>
    [
        new() { NameLt = "Agrotechnologijų fakulteto biblioteka", NameEn = "Faculty of Agrotechnologies Library", Address = "Studentų g. 39A, Vilnius" },
        new() { NameLt = "Ekonomikos fakulteto biblioteka", NameEn = "Faculty of Economics Library", Address = "Studentų g. 39A, Vilnius" },
        new() { NameLt = "Pedagogikos fakulteto biblioteka", NameEn = "Faculty of Pedagogy Library", Address = "Studentų g. 39A, Vilnius" },
        new() { NameLt = "Elektronikos ir informatikos fakulteto biblioteka", NameEn = "Faculty of Electronics and Informatics Library", Address = "J. Jasinskio g. 15, Vilnius" },
        new() { NameLt = "Statybos fakulteto biblioteka", NameEn = "Faculty of Civil Engineering Library", Address = "Antakalnio g. 54, Vilnius" },
        new() { NameLt = "Sveikatos priežiūros fakulteto biblioteka", NameEn = "Faculty of Health Care Library", Address = "Didlaukio g. 45, Vilnius" },
        new() { NameLt = "Technikos, Menų ir dizaino fakultetų biblioteka", NameEn = "Faculties of Technology and Arts & Design Library", Address = "Olandų g. 16, Vilnius" },
        new() { NameLt = "Verslo vadybos fakulteto biblioteka", NameEn = "Faculty of Business Management Library", Address = "Didlaukio g. 49, Vilnius" },
    ];

    // Keyed by the "category" value in books.json.
    private static Dictionary<string, Category> Categories() => new()
    {
        ["lithuanian"] = new() { NameLt = "Lietuvių literatūra", NameEn = "Lithuanian literature" },
        ["fiction"] = new() { NameLt = "Grožinė literatūra", NameEn = "Fiction" },
        ["crime"] = new() { NameLt = "Detektyvai ir trileriai", NameEn = "Crime & Thrillers" },
        ["fantasy"] = new() { NameLt = "Fantastika", NameEn = "Fantasy & Sci-fi" },
        ["biography"] = new() { NameLt = "Biografijos ir atsiminimai", NameEn = "Biography & Memoir" },
        ["history"] = new() { NameLt = "Istorija", NameEn = "History" },
        ["psychology"] = new() { NameLt = "Psichologija ir saviugda", NameEn = "Psychology & Self-help" },
        ["business"] = new() { NameLt = "Verslas ir ekonomika", NameEn = "Business & Economics" },
        ["it"] = new() { NameLt = "IT ir programavimas", NameEn = "IT & Programming" },
        ["health"] = new() { NameLt = "Sveikata ir medicina", NameEn = "Health & Medicine" },
        ["science"] = new() { NameLt = "Mokslas", NameEn = "Science" },
        ["art"] = new() { NameLt = "Menas ir dizainas", NameEn = "Art & Design" },
    };

    // ExternalId matches the dev sign-in scheme (milestone 3); example.com so no email can reach a real person.
    private static (User, User, User, User, User) Users(DateTimeOffset now) =>
    (
        new() { ExternalId = "dev-student-1", Email = "ieva.kazlauskaite@example.com", DisplayName = "Ieva Kazlauskaitė", CreatedAt = now },
        new() { ExternalId = "dev-student-2", Email = "mantas.jonaitis@example.com", DisplayName = "Mantas Jonaitis", CreatedAt = now },
        new() { ExternalId = "dev-student-3", Email = "lukas.petrauskas@example.com", DisplayName = "Lukas Petrauskas", CreatedAt = now },
        new() { ExternalId = "dev-librarian-1", Email = "rasa.vaitkiene@example.com", DisplayName = "Rasa Vaitkienė", Role = UserRole.Librarian, CreatedAt = now },
        new() { ExternalId = "dev-admin-1", Email = "tomas.stankevicius@example.com", DisplayName = "Tomas Stankevičius", Role = UserRole.Admin, CreatedAt = now }
    );

    private static List<WishlistItem> WishlistItems(DateTimeOffset now) =>
    [
        new() { Title = "Project Hail Mary", Author = "Andy Weir", CreatedAt = now.AddDays(-20) },
        new() { Title = "Petro imperatorė", Author = "Kristina Sabaliauskaitė", CreatedAt = now.AddDays(-18) },
        new() { Title = "The Psychology of Money", Author = "Morgan Housel", CreatedAt = now.AddDays(-15) },
        new() { Title = "Designing Data-Intensive Applications", Author = "Martin Kleppmann", CreatedAt = now.AddDays(-12) },
        new() { Title = "Tomorrow, and Tomorrow, and Tomorrow", Author = "Gabrielle Zevin", CreatedAt = now.AddDays(-8) },
    ];

    private sealed record SeedBook(string Title, string Author, int? Year, string? Isbn, BookLanguage Language, string Category, string CoverUrl);
}
