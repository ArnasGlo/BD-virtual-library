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
        builder.HasIndex(l => l.CopyId, "IX_Loans_CopyId_Open")
            .IsUnique()
            .HasFilter("\"Status\" IN ('Active', 'ReturnPending')");
        // The partial index above doesn't cover closed loans: copy history and FK checks need this one.
        builder.HasIndex(l => l.CopyId);
    }
}
