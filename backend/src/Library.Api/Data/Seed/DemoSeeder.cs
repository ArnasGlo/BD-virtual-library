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
            AddPeopleAndActivity(db, copies, time.GetUtcNow(), withFakeAdmin: true);
        }

        await db.SaveChangesAsync(ct);
    }

    // Live demo, run by hand after seed-catalog (notes/deploy.md): the real account the demo is recorded with becomes
    // Admin and gets activity of its own, next to the fake people from the local seed (minus their fake admin) and
    // about two years of returned loans so the dashboard charts have something to show. Runs once.
    public static async Task SeedDemoAsync(LibraryDbContext db, TimeProvider time, string accountEmail, CancellationToken ct)
    {
        var account = await db.Users.SingleOrDefaultAsync(u => u.Email.ToLower() == accountEmail.ToLower(), ct)
            ?? throw new InvalidOperationException($"No user {accountEmail}: sign in once with that account first.");
        if (await db.Users.AnyAsync(u => u.ExternalId.StartsWith("dev-"), ct))
        {
            throw new InvalidOperationException("The demo people already exist: wipe the database to seed again.");
        }

        var copies = await db.Copies.Include(c => c.Book).ThenInclude(b => b.Category).Include(c => c.Branch)
            .OrderBy(c => c.Id).ToListAsync(ct);
        if (copies.Count == 0 || copies.Any(c => c.State != CopyState.Available))
        {
            throw new InvalidOperationException("Expected a freshly seeded catalog (seed-catalog) with every copy on the shelf.");
        }

        var now = time.GetUtcNow();
        account.Role = UserRole.Admin;
        // The app is already running on live, so its voting job has opened this month's round.
        var openRound = await db.VotingRounds.SingleOrDefaultAsync(r => r.Month == VilniusMonth(now), ct);
        // Older than the oldest history below, so nobody borrowed before their account existed.
        var people = AddPeopleAndActivity(db, copies, now, withFakeAdmin: false, openRound, peopleCreatedAt: now.AddDays(-740));
        AddAccountActivity(db, account, people, now);
        AddReadingHistory(db, copies, people, account, now);
        await db.SaveChangesAsync(ct);
    }

    private static People AddPeopleAndActivity(
        LibraryDbContext db, List<Copy> copies, DateTimeOffset now, bool withFakeAdmin,
        VotingRound? openRound = null, DateTimeOffset? peopleCreatedAt = null)
    {
        var (ieva, mantas, lukas, librarian, admin) = Users(peopleCreatedAt ?? now);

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
        var round = openRound ?? new VotingRound { Month = VilniusMonth(now) };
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

        db.AddRange(ieva, mantas, lukas, librarian);
        if (withFakeAdmin)
        {
            db.Add(admin);
        }

        db.AddRange(loans);
        db.Add(reservation);
        db.Add(queueEntry);
        db.AddRange(wishlist);
        db.Add(lastWinner);
        db.AddRange(votes);
        db.AddRange(suggestions);
        return new People(ieva, mantas, lukas, librarian, onlyCopy, CopyOfAnotherBook);
    }

    // Kept within the hold limit (5) with room to spare: the video reserves and borrows live. Due soon rather than
    // overdue, since an overdue loan would block both.
    private static void AddAccountActivity(LibraryDbContext db, User account, People people, DateTimeOffset now)
    {
        // Due in 3 days, the most the banner counts as soon: run the seed on the recording day (notes/deploy.md).
        db.Add(Borrowed(people.CopyOfAnotherBook(), account, now.AddDays(-27)));
        // A day old, so it waits for confirmation without being a mismatch yet (Mantas has that one).
        db.Add(ReturnPending(people.CopyOfAnotherBook(), account, borrowedAt: now.AddDays(-21), returnedAt: now.AddDays(-1)));

        var reservedCopy = people.CopyOfAnotherBook();
        reservedCopy.State = CopyState.Reserved;
        db.Add(new Reservation { Copy = reservedCopy, User = account, CreatedAt = now.AddHours(-3), ExpiresAt = now.AddDays(2) });

        // Second in the queue behind Lukas.
        db.Add(new QueueEntry { Book = people.OnlyCopy.Book, Branch = people.OnlyCopy.Branch, User = account, CreatedAt = now.AddDays(-1) });

        db.Add(new BookSuggestion
        {
            User = account,
            Title = "Onyx Storm",
            Author = "Rebecca Yarros",
            Note = "Trečioji serijos knyga, Fourth Wing ir Iron Flame jau yra.",
            CreatedAt = now.AddDays(-1),
        });
    }

    // Returned and confirmed loans spread over about two years, each person leaning to a few categories, so the
    // per-month chart, the favourite categories and "this year vs last year" all have data. Copies stay on the shelf.
    private static void AddReadingHistory(LibraryDbContext db, List<Copy> copies, People people, User account, DateTimeOffset now)
    {
        var random = new Random(RandomSeed);
        var readers = new (User User, int Reads, string[] Categories)[]
        {
            (account, 26, ["IT & Programming", "Fantasy & Sci-fi", "Crime & Thrillers", "Psychology & Self-help", "Fiction"]),
            (people.Ieva, 14, ["Lithuanian literature", "Fiction", "Biography & Memoir"]),
            (people.Mantas, 10, ["Business & Economics", "IT & Programming", "History"]),
            (people.Lukas, 10, ["Fantasy & Sci-fi", "Science", "Crime & Thrillers"]),
        };
        var usedCopies = new HashSet<Copy>();

        foreach (var (user, reads, categories) in readers)
        {
            var readBooks = new HashSet<Book>();
            for (var i = 0; i < reads; i++)
            {
                // Earlier categories in the list come up more often, so the favourites chart has a clear order.
                var category = categories[Math.Min(random.Next(categories.Length), random.Next(categories.Length))];
                var unread = copies.Where(c => c.State == CopyState.Available && categories.Contains(c.Book.Category.NameEn)
                    && !usedCopies.Contains(c) && !readBooks.Contains(c.Book)).ToList();
                // A small category runs out of unread titles; then any of the person's categories will do.
                var choices = unread.Where(c => c.Book.Category.NameEn == category).ToList() is { Count: > 0 } inCategory
                    ? inCategory
                    : unread;
                if (choices.Count == 0)
                {
                    throw new InvalidOperationException($"No unread books left in {string.Join(", ", categories)} for {user.DisplayName}.");
                }

                var copy = choices[random.Next(choices.Count)];
                usedCopies.Add(copy);
                readBooks.Add(copy.Book);

                var borrowedAt = now.AddDays(-random.Next(12, 720)).AddHours(-random.Next(24));
                var returnedAt = Min(borrowedAt.AddDays(random.Next(4, 29)), now.AddDays(-2));
                db.Add(new Loan
                {
                    Copy = copy,
                    User = user,
                    BorrowedAt = borrowedAt,
                    DueAt = borrowedAt.AddDays(30),
                    ReturnedAt = returnedAt,
                    ConfirmedAt = returnedAt.AddDays(1),
                    ConfirmedBy = people.Librarian,
                    Status = LoanStatus.Closed,
                });
            }
        }
    }

    private static DateOnly VilniusMonth(DateTimeOffset now)
    {
        var vilnius = TimeZoneInfo.ConvertTime(now, TimeZoneInfo.FindSystemTimeZoneById("Europe/Vilnius"));
        return new DateOnly(vilnius.Year, vilnius.Month, 1);
    }

    private static DateTimeOffset Min(DateTimeOffset a, DateTimeOffset b) => a < b ? a : b;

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

    // What the demo seed builds on. CopyOfAnotherBook hands out copies of titles nobody holds yet, so no hold breaks
    // the one-hold-per-title rule.
    private sealed record People(User Ieva, User Mantas, User Lukas, User Librarian, Copy OnlyCopy, Func<Copy> CopyOfAnotherBook);

    private sealed record SeedBook(string Title, string Author, int? Year, string? Isbn, BookLanguage Language, string Category, string CoverUrl);
}
