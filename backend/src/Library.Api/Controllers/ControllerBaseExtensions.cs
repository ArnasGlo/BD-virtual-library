using Library.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Library.Api.Controllers;

public static class ControllerBaseExtensions
{
    public static ActionResult ToActionResult(this ControllerBase controller, Result result) =>
        result.Error is null ? controller.NoContent() : controller.ToProblem(result.Error);

    public static ActionResult<T> ToActionResult<T>(this ControllerBase controller, Result<T> result) =>
        result.Error is null ? controller.Ok(result.Value) : controller.ToProblem(result.Error);

    public static ObjectResult ToProblem(this ControllerBase controller, ServiceError error) =>
        controller.Problem(detail: error.MessageKey, statusCode: error.Kind switch
        {
            ErrorKind.NotFound => StatusCodes.Status404NotFound,
            ErrorKind.Invalid => StatusCodes.Status400BadRequest,
            ErrorKind.Conflict => StatusCodes.Status409Conflict,
            ErrorKind.Unavailable => StatusCodes.Status503ServiceUnavailable,
            _ => throw new ArgumentOutOfRangeException(nameof(error), error.Kind, null),
        });
}
