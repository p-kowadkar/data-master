#pragma once

#include <cstdint>
#include <string_view>

// Saved bits are append-only. The low bits identify which clues the player has actually found.
namespace Street
{
enum Flag : int32_t
{
	Missing = 1 << 0, Roof = 1 << 1, Drain = 1 << 2, Voice = 1 << 3,
	Mended = 1 << 4, Scorched = 1 << 5, Moon = 1 << 6, Following = 1 << 7,
	Lamp = 1 << 8, MetSage = 1 << 9, Alert = 1 << 10, Visited = 1 << 11
};
constexpr int32_t Routes = Roof | Drain | Voice;
constexpr int32_t Market = Mended | Scorched;
constexpr bool Valid(int32_t S)
{
	return !(S & ~((Visited << 1)-1)) && (S & Market) != Market &&
		(!(S & (Routes | Moon | Alert)) || (S & Missing)) &&
		(!(S & Following) || (S & Moon)) && (!(S & Visited) || (S & Routes)) &&
		(!(S & Alert) || !(S & Voice));
}

enum class Result { Unchanged, Disappeared, Clue, Fixed, Burned, Called, Dismissed, Wrong, Entered };
inline Result Apply(int32_t& S, Flag Event)
{
	if (Event == Missing && !(S & Missing)) { S |= Missing; return Result::Disappeared; }
	if ((Event & Market) && !(S & Market))
	{
		S |= Event;
		return Event == Mended ? Result::Fixed : Result::Burned;
	}
	if (!(S & Missing)) return Result::Unchanged;
	if ((Event & Routes) && !(S & Event))
	{
		if (Event == Voice) S &= ~Alert;
		S |= Event;
		return Result::Clue;
	}
	if (Event == Visited && (S & Routes) && !(S & Visited)) { S |= Visited; return Result::Entered; }
	if (Event == Following)
	{
		S |= Moon;
		S ^= Following;
		return S & Following ? Result::Called : Result::Dismissed;
	}
	return Result::Unchanged;
}

// Literal output only. No string interpolation, trimming or case folding.
inline Result Speak(int32_t& S, std::string_view Word)
{
	if (!(S & Missing)) return Result::Unchanged;
	if (Word == "moonlight") return Apply(S, Following);
	if (S & Voice) return Result::Unchanged;
	if (Word == ((S & Alert) ? "ember" : "demon destructo")) return Apply(S, Voice);
	S ^= Alert;
	return Result::Wrong;
}
}
