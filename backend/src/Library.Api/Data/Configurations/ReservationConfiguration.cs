using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Library.Api.Data.Configurations;

public class ReservationConfiguration : IEntityTypeConfiguration<Reservation>
{
    public void Configure(EntityTypeBuilder<Reservation> builder) =>
        // Second guard after the xmin check: a copy can't be held for two people.
        builder.HasIndex(r => r.CopyId).IsUnique().HasFilter("\"Status\" = 'Active'");
}
