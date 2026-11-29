using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Library.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddWishlistCover : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CoverContentType",
                table: "WishlistItems",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<byte[]>(
                name: "CoverImage",
                table: "WishlistItems",
                type: "bytea",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CoverContentType",
                table: "WishlistItems");

            migrationBuilder.DropColumn(
                name: "CoverImage",
                table: "WishlistItems");
        }
    }
}
