#pragma once

#include <array>
#include <cmath>
#include "BellScript.h"

// Distances in centimetres in the causeway's local frame. A relay counts as one hit.
namespace Flood
{
constexpr int Imps=4, Relay=Imps, Nodes=Imps+1, MaxLinks=3;
constexpr int RainCost=20, ArcCost=15, PulseCost=5;
constexpr float RainTime=5, RainRecovery=6, ArcRecovery=3, EchoRecovery=5;
constexpr double RainRadius=460;
constexpr int Cages(int Wave) { return Wave==0 ? 2 : Wave==1 ? 5 : 0; }

struct Point
{
	double X=0, Y=0;
	double Distance2(Point B) const { return (X-B.X)*(X-B.X)+(Y-B.Y)*(Y-B.Y); }
};

struct Water
{
	bool Sluice=false;
	Point Rain{};
	float Left=0;

	unsigned Pools(Point P) const
	{
		unsigned Mask=0;
		if (P.X>=700 && P.X<=1700 && std::abs(P.Y)<=420) Mask|=1;
		if (Sluice && P.X>=1650 && P.X<=2720 && P.Y>=-155 && P.Y<=500) Mask|=3;
		if (Left>0 && Rain.Distance2(P)<=RainRadius*RainRadius) Mask|=4;
		return Mask;
	}
};

struct Conductor
{
	Point At{};
	bool Active=false;
};

struct Path
{
	std::array<int,MaxLinks> Id{}, Parent{};
	int Count=0;
};

template<typename ClearLine>
Path Discharge(const Water& Wet,const std::array<Conductor,Nodes>& Field,int Start,ClearLine Visible)
{
	Path Result;
	if (Start<0 || Start>=Nodes || !Field[Start].Active) return Result;
	Result.Id[Result.Count++]=Start;
	unsigned Seen=1u<<Start;
	while (Result.Count<MaxLinks)
	{
		// Branch from any energised node. Two flanks may each be close to the first
		// target without being close to one another.
		int Pick=-1, Parent=-1;
		double Best=575.*575.;
		for (int J=0; J<Result.Count; ++J)
		{
			const int Last=Result.Id[J];
			const auto A=Field[Last].At;
			const auto Pool=Wet.Pools(A);
			for (int I=0; I<Nodes; ++I)
			{
				if ((Seen & (1u<<I)) || !Field[I].Active || !(Pool & Wet.Pools(Field[I].At))) continue;
				const double Dist=A.Distance2(Field[I].At);
				if (Dist<=Best && Visible(Last,I)) { Pick=I; Parent=Last; Best=Dist; }
			}
		}
		if (Pick<0) break;
		Result.Parent[Result.Count]=Parent;
		Result.Id[Result.Count++]=Pick;
		Seen|=1u<<Pick;
	}
	return Result;
}

enum class Spell { Spark, Arc, Echo };
enum class Impact { Block, Hit, Break, Stagger, Down };

struct Imp
{
	int Health=3;
	bool Guard=false, Alert=false;
	float Stun=0, Resist=0, Windup=0, Recovery=0, Listen=0, Scatter=0;

	Impact Strike(Spell Action,bool Wet,bool Front)
	{
		Alert=true;
		if (Action==Spell::Spark && Front && Guard) return Impact::Block;
		const bool Broken=Guard && Wet && Action==Spell::Arc;
		if (Broken) Guard=false;
		if (Action!=Spell::Echo) Health-=Action==Spell::Arc ? 2 : 1;
		if (Health<=0) { Health=0; Windup=0; return Impact::Down; }
		const bool Stop=Action!=Spell::Spark || Resist<=0;
		if (Stop)
		{
			Stun=Action==Spell::Echo ? 2.25f : Action==Spell::Arc ? 1.f : .36f;
			Windup=0;
			Resist=1.35f;
		}
		return Broken ? Impact::Break : Stop ? Impact::Stagger : Impact::Hit;
	}

	void Tick(float Dt)
	{
		auto Decay=[Dt](float& V){ V=V>Dt ? V-Dt : 0; };
		Decay(Stun); Decay(Resist); Decay(Recovery); Decay(Listen); Decay(Scatter);
	}
};

// One pulse per locked ID. Abandon partial sequences when a target is lost.
struct Latches
{
	int Wave=0, Struck=0;
	int Count() const { return Cages(Wave); }
	bool Release(int Index,bool Visible)
	{
		if (!Visible || !Count() || Index!=Struck) { Struck=0; return false; }
		if (++Struck!=Count()) return false;
		Struck=0;
		++Wave;
		return true;
	}
};

inline int Cost(const BellScript::Result& Prepared,int Sensed)
{
	return Sensed>0 && Sensed<=BellScript::MaxTargets && Prepared.ValidFor(Sensed) ? Sensed*PulseCost : 0;
}
}
