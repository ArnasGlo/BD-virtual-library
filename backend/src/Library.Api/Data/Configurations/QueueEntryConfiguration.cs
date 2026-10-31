using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Library.Api.Data.Configurations;

public class QueueEntryConfiguration : IEntityTypeConfiguration<QueueEntry>
{
    public void Configure(EntityTypeBuilder<QueueEntry> builder)
    {
        // One hold per title per person across all branches, so one queue entry per title too.
        builder.HasIndex(q => new { q.BookId, q.UserId }).IsUnique();
        builder.HasIndex(q => new { q.BookId, q.BranchId, q.CreatedAt });
    }
}
