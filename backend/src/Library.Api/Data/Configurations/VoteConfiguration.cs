using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Library.Api.Data.Configurations;

public class VoteConfiguration : IEntityTypeConfiguration<Vote>
{
    public void Configure(EntityTypeBuilder<Vote> builder) =>
        // One vote per person per round; changing a vote updates this row.
        builder.HasIndex(v => new { v.RoundId, v.UserId }).IsUnique();
}
