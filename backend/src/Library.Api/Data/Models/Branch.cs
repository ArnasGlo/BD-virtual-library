namespace Library.Api.Data.Models;

public class Branch
{
    public int Id { get; set; }
    public required string NameLt { get; set; }
    public required string NameEn { get; set; }
    public required string Address { get; set; }
}
