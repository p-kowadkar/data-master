#pragma once

#include "ArchiveRules.h"
#include <cmath>

namespace Vault
{
enum Phase { Swing, Chains, Bench, Crossing, LastSwing, Victory };
constexpr int Both=3;
constexpr double Pitch=360, Start=1710, End=Start+3*Pitch;
constexpr int Tiles[3][3]={{4,0,5},{6,7,3},{1,2,4}};

constexpr int Reading(int Row,int Lane,bool Mirror)
{
	return Tiles[Row][Mirror ? 1-Lane : Lane+1];
}
constexpr bool Safe(int Row,int Lane,bool Mirror)
{
	return Row>=0 && Row<3 && Lane>=-1 && Lane<=1 &&
		!AtlasTrial::Readings[Reading(Row,Lane,Mirror)].Trap;
}
enum Step { Ignored, Advance, Fault, Finish };
inline Step Footing(double X,double Y,int Passed,bool Mirror)
{
	if (X<Start) return Ignored;
	if (X>=End) return Passed==3 ? Finish : Fault;
	const int Row=int((X-Start)/Pitch);
	const int Lane=int(std::round(Y/Pitch));
	if (Row>Passed || !Safe(Row,Lane,Mirror)) return Fault;
	return Row==Passed ? Advance : Ignored;
}

// The layout is authoritative. A score changes only the advice at the bench.
inline int Miss(const AtlasTrial::Forecast& Ward,int Pair,bool ChosenTrap)
{
	if (ChosenTrap!=AtlasTrial::Readings[Pair].Trap) return Pair;
	for (int I=0; I<8; ++I)
		if ((Ward.Score[I]>=.5)!=AtlasTrial::Readings[I].Trap) return I;
	return -1;
}
constexpr int NextPair(int N) { return 4+(N-4+1)%4; }
constexpr int Swarm(bool Mirror) { return Mirror ? 3 : 2; }
constexpr bool Valid(int Beat,int Anchors,int Test,int Wrong,int Passed,bool Won,bool Mirror)
{
	return Beat>=Swing && Beat<=Victory && Anchors>=0 && Anchors<=Both &&
		(Beat==Swing ? !Anchors : Beat==Chains ? Anchors<Both : Anchors==Both) &&
		Test>=4 && Test<8 && Wrong>=-1 && Wrong<8 && Passed>=0 && Passed<=2 &&
		(Beat<Bench ? !Passed && Wrong==-1 : Beat==Bench ? Passed<2 : Passed==2 && Wrong==-1) &&
		(!Mirror || Won) && (Beat!=Victory || Won) && (!Won || Beat==Victory || Mirror);
}

// Sweep angle runs from left to right as seen from the entrance.
inline double Fraction(double X,double Y,double Pivot)
{
	return .5+std::atan2(Y,Pivot-X)/2.8;
}
constexpr bool Intersects(double Prev,double Now,double At)
{
	return Prev<=At+.036 && Now>=At-.036;
}
struct Charge
{
	enum Action { Spark=1, Evade=2, Cover=4, Magic=8 };
	int Seen=0;
	bool Full() const { return (Seen & (Seen-1))!=0; }
	void Earn(Action A) { if (!Full()) Seen|=A; }
	bool Spend()
	{
		if (!Full()) return false;
		Seen=0;
		return true;
	}
};
}
