using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Library.Api.Data.Configurations;

public class CopyConfiguration : IEntityTypeConfiguration<Copy>
{
    public void Configure(EntityTypeBuilder<Copy> builder)
    {
        builder.Property(c => c.Code).HasMaxLength(16);
        builder.Property(c => c.Version).IsRowVersion();

        builder.HasIndex(c => c.Code).IsUnique();
    }
}
