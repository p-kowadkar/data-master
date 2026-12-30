#pragma once

#include <array>
#include <string_view>

namespace AtlasTrial
{
enum Station { Town, Landing, Loops, Prism, Ring, Ward, Bank, VaultGate, Arena };
enum class Outcome { Invalid, Length, Boundary, Pass };
constexpr int Bit(int Room) { return Room>=Loops && Room<=Ward ? 1 << (Room-Loops) : 0; }

struct Row
{
	int Count, Limit;
};
constexpr std::array<Row,6> Demands{{{4,2},{3,1},{5,4},{2,3},{6,3},{4,0}}};
constexpr std::array<int,6> Heat{4,5,6,7,2,8};
constexpr std::array<int,4> Chimes{3,2,4,5};

struct Report
{
	Outcome Status = Outcome::Invalid;
	const char* Error = nullptr;
	int Line = 0;
	Row Input{};
	int Index = 0, Emitted = 0, Checked = 0;
	std::array<char,13> Trace{};
};
Report Check(int Room, std::string_view Source, int First);
Row Next(int Room,int First);

struct Gem
{
	double Left, Right;
	bool Trap;
};
constexpr std::array<Gem,8> Readings{{
	{0,0,false},{0,1,true},{1,0,true},{1,1,false},
	{.92,.86,false},{.12,.94,true},{.88,.06,true},{.08,.13,false}
}};
struct Forecast
{
	std::array<double,8> Score{};
	int Correct = 0;
};
Forecast Train(int Width);
}
