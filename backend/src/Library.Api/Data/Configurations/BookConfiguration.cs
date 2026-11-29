using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Library.Api.Data.Configurations;

public class BookConfiguration : IEntityTypeConfiguration<Book>
{
    public void Configure(EntityTypeBuilder<Book> builder)
    {
        builder.Property(b => b.Title).HasMaxLength(300);
        builder.Property(b => b.Author).HasMaxLength(300);
        builder.Property(b => b.Isbn).HasMaxLength(13);
        builder.Property(b => b.Description).HasMaxLength(2000);
        builder.Property(b => b.CoverUrl).HasMaxLength(500);
        builder.Property(b => b.CoverContentType).HasMaxLength(20);

        // Postgres allows many NULLs in a unique index, so books without an ISBN are fine.
        builder.HasIndex(b => b.Isbn).IsUnique();
    }
}
