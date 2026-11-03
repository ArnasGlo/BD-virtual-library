using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Library.Api.Data.Configurations;

public class BookSuggestionConfiguration : IEntityTypeConfiguration<BookSuggestion>
{
    public void Configure(EntityTypeBuilder<BookSuggestion> builder)
    {
        builder.Property(s => s.Title).HasMaxLength(300);
        builder.Property(s => s.Author).HasMaxLength(300);
        builder.Property(s => s.LinkOrIsbn).HasMaxLength(500);
        builder.Property(s => s.Note).HasMaxLength(1000);
    }
}
