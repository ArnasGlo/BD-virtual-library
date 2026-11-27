using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Library.Api.Data.Configurations;

public class WishlistItemConfiguration : IEntityTypeConfiguration<WishlistItem>
{
    public void Configure(EntityTypeBuilder<WishlistItem> builder)
    {
        builder.Property(w => w.Title).HasMaxLength(300);
        builder.Property(w => w.Author).HasMaxLength(300);
        builder.Property(w => w.Isbn).HasMaxLength(13);
        builder.Property(w => w.Note).HasMaxLength(1000);
        builder.Property(w => w.CoverContentType).HasMaxLength(20);
    }
}
