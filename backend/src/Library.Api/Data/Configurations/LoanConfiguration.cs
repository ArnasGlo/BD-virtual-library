using Library.Api.Data.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Library.Api.Data.Configurations;

public class LoanConfiguration : IEntityTypeConfiguration<Loan>
{
    public void Configure(EntityTypeBuilder<Loan> builder)
    {
        builder.HasOne(l => l.User).WithMany().HasForeignKey(l => l.UserId);
        builder.HasOne(l => l.ConfirmedBy).WithMany().HasForeignKey(l => l.ConfirmedById);

        // Second guard after the xmin check: a copy is on at most one open loan.
        builder.HasIndex(l => l.CopyId).IsUnique().HasFilter("\"Status\" IN ('Active', 'ReturnPending')");
    }
}
