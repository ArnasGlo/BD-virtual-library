using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Library.Api.Data.Configurations;

public class CategoryConfiguration : IEntityTypeConfiguration<Category>
{
    public void Configure(EntityTypeBuilder<Category> builder)
    {
        builder.Property(c => c.NameLt).HasMaxLength(100);
        builder.Property(c => c.NameEn).HasMaxLength(100);

        builder.HasIndex(c => c.NameLt).IsUnique();
        builder.HasIndex(c => c.NameEn).IsUnique();
    }
}
