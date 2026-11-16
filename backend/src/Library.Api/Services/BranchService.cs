using Library.Api.Data;
using Library.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Library.Api.Services;

public class BranchService(LibraryDbContext db) : IBranchService
{
    public Task<List<BranchDto>> ListAsync(CancellationToken ct) =>
        db.Branches.AsNoTracking()
            .OrderBy(b => EF.Functions.Collate(b.NameLt, Collations.Lithuanian))
            .Select(b => new BranchDto(b.Id, b.NameLt, b.NameEn, b.Address))
            .ToListAsync(ct);
}
