using Library.Api.Services;

namespace Library.Api.Tests;

public class CopyCodeGeneratorTests
{
    [Fact]
    public void NewCode_Has16CharactersFromTheAlphabet()
    {
        var code = CopyCodeGenerator.NewCode();

        Assert.Equal(16, code.Length);
        Assert.All(code, c => Assert.Contains(c, CopyCodeGenerator.Alphabet));
    }

    [Fact]
    public void Alphabet_LeavesOutLookAlikeCharacters()
    {
        Assert.DoesNotContain('0', CopyCodeGenerator.Alphabet);
        Assert.DoesNotContain('O', CopyCodeGenerator.Alphabet);
        Assert.DoesNotContain('1', CopyCodeGenerator.Alphabet);
        Assert.DoesNotContain('I', CopyCodeGenerator.Alphabet);
    }

    [Fact]
    public void NewCode_DoesNotRepeat()
    {
        var codes = Enumerable.Range(0, 10_000).Select(_ => CopyCodeGenerator.NewCode()).ToHashSet();

        Assert.Equal(10_000, codes.Count);
    }
}
