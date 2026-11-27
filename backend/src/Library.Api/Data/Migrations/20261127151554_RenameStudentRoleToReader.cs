using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Library.Api.Data.Migrations
{
    // Roles are stored by name, so existing profiles must follow the enum rename or they would no longer load.
    /// <inheritdoc />
    public partial class RenameStudentRoleToReader : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""UPDATE "Users" SET "Role" = 'Reader' WHERE "Role" = 'Student';""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""UPDATE "Users" SET "Role" = 'Student' WHERE "Role" = 'Reader';""");
        }
    }
}
