using Library.Api.Data.Models;

namespace Library.Api.Dtos;

// Readers see their own; staff see everyone's with the suggester's name.
public record SuggestionDto(
    int Id,
    string Title,
    string? Author,
    string? LinkOrIsbn,
    string? Note,
    SuggestionStatus Status,
    DateTimeOffset CreatedAt,
    string SuggestedBy);
