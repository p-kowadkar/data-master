#pragma once

#include <array>
#include <string_view>

namespace BellScript
{
constexpr int MaxSource = 300;
constexpr int MaxTrips = 12;
constexpr int MaxText = 160;
constexpr int MaxTargets = 6;
constexpr int MaxSteps = 128;

enum class Action : unsigned char { None, Chime };

struct Result
{
	const char* Error = nullptr;
	int Line = 0;
	int Steps = 0;
	int Trips = 0;
	int Pulses = 0;
	std::array<Action, MaxTrips> Events{};
	std::array<char, MaxText + 1> Text{};

	bool ValidFor(int Count) const;
};

// No Unreal dependencies. Input is a bounded ASCII view and the result owns its entire trace.
Result Evaluate(std::string_view Source, int Count);
// Exactly one additional input exists at an Archive station.
Result Steps(std::string_view Source, int Count, int Limit);
Result HeatStrip(std::string_view Source, int Heat);
}
