using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Data;

public class LibraryDbContext(DbContextOptions<LibraryDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Book> Books => Set<Book>();
    public DbSet<Copy> Copies => Set<Copy>();
    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<QueueEntry> QueueEntries => Set<QueueEntry>();
    public DbSet<Loan> Loans => Set<Loan>();
    public DbSet<VotingRound> VotingRounds => Set<VotingRound>();
    public DbSet<WishlistItem> WishlistItems => Set<WishlistItem>();
    public DbSet<Vote> Votes => Set<Vote>();
    public DbSet<BookSuggestion> BookSuggestions => Set<BookSuggestion>();
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder) =>
        // Readable values in the DB, and adding an enum member can't silently shift stored numbers.
        configurationBuilder.Properties<Enum>().HaveConversion<string>().HaveMaxLength(30);

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Catalog search ignores Lithuanian letters, so "sesely" finds "šešėly".
        modelBuilder.HasPostgresExtension("unaccent");
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(LibraryDbContext).Assembly);

        // Loans, votes and reservations are history: deleting a parent must never take them with it.
        foreach (var foreignKey in modelBuilder.Model.GetEntityTypes().SelectMany(e => e.GetForeignKeys()))
        {
            foreignKey.DeleteBehavior = DeleteBehavior.Restrict;
        }
    }
}
