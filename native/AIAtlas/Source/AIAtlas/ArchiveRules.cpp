#include "ArchiveRules.h"
#include "BellScript.h"
#include <algorithm>
#include <cmath>

namespace AtlasTrial
{
Row Next(int Room, int First)
{
	if (First < 0) return {};
	if (Room==Loops) return {Chimes[First%Chimes.size()],0};
	if (Room==Prism) return {1,Heat[First%Heat.size()]};
	if (Room==Ring) return Demands[First%Demands.size()];
	return {};
}

static Report Probe(int Room, std::string_view Source, Row Input)
{
	Report R;
	R.Input = Input;
	const auto Output = Room==Loops ? BellScript::Evaluate(Source,Input.Count) :
		Room==Prism ? BellScript::HeatStrip(Source,Input.Limit) :
		BellScript::Steps(Source,Input.Count,Input.Limit);
	if (Output.Error) { R.Error = Output.Error; R.Line = Output.Line; return R; }
	if (Room==Loops)
	{
		for (int I=0; I<Output.Pulses; ++I) R.Trace[R.Emitted++] = 'o';
	}
	else
	{
		std::string_view Remaining(Output.Text.data());
		while (!Remaining.empty())
		{
			const auto End = Remaining.find('\n');
			const auto Word = Remaining.substr(0,End);
			if (End==std::string_view::npos || (Word!="walk" && Word!="jump") || R.Emitted>=12)
			{
				R.Error = "Print walk or jump, one line per step (12 maximum).";
				return R;
			}
			R.Trace[R.Emitted++] = Word=="jump" ? 'J' : 'W';
			Remaining.remove_prefix(End+1);
		}
	}
	if (R.Emitted!=Input.Count)
	{
		R.Status = Room==Prism ? Outcome::Boundary : Outcome::Length;
		R.Index = std::min(R.Emitted,Input.Count);
		return R;
	}
	if (Room!=Loops)
	{
		for (int I=0; I<Input.Count; ++I)
		{
			const bool Jump = Room==Prism ? Input.Limit>=5 : I>=Input.Limit;
			if (Jump!=(R.Trace[I]=='J')) { R.Status=Outcome::Boundary; R.Index=I; return R; }
		}
	}
	R.Status = Outcome::Pass;
	return R;
}

Report Check(int Room, std::string_view Source, int First)
{
	if (First<0 || First>=6 || Room<Loops || Room>Ring) return {};
	const int N = Room==Loops ? Chimes.size() : Room==Prism ? Heat.size() : Demands.size();
	Report Best;
	for (int I=0; I<N; ++I)
	{
		auto R = Probe(Room,Source,Next(Room,First+I));
		if (R.Status==Outcome::Invalid) return R;
		// Length outranks a bad decision even if it appears on a later example.
		if (!I || R.Status<Best.Status) Best = R;
	}
	Best.Checked = N;
	return Best;
}

Forecast Train(int Width)
{
	Forecast Result;
	if (Width<0 || Width>4) return Result;
	// Initial values from the prologue's random.Random(0). Each width starts at offset zero.
	constexpr double Seed[] = {0.6888437030500962,0.515908805880605,-0.15885683833831,
		-0.4821664994140733,0.02254944273721704,-0.19013172509917142,0.5675971780695452,
		-0.3933745478421451,-0.04680609169528838,0.1667640789100624,0.8162257703906703,
		0.009373711634780513,-0.43632431120059234,0.5116084083144479,0.23673799335066326,
		-0.4989873172751189,0.8194925119364802};
	const int Features = Width ? Width : 2;
	double Layer[4][3]{}, Output[5]{};
	for (int J=0; J<Width; ++J)
		for (int K=0; K<3; ++K) Layer[J][K]=Seed[3*J+K];
	for (int J=0; J<=Features; ++J) Output[J]=Seed[3*Width+J];
	for (int Epoch=0; Epoch<=500; ++Epoch)
	{
		double Back[4][3]{}, Gradient[5]{};
		const bool Measure = Epoch==500;
		for (int N=0; N<(Measure ? 8 : 4); ++N)
		{
			const auto& G=Readings[N];
			const double X[]={2*G.Left-1,2*G.Right-1,1};
			double F[5]={X[0],X[1]};
			for (int J=0; J<Width; ++J)
				F[J]=std::tanh(X[0]*Layer[J][0]+X[1]*Layer[J][1]+Layer[J][2]);
			F[Features]=1;
			double Sum=0;
			for (int J=0; J<=Features; ++J) Sum+=Output[J]*F[J];
			const double Score=1/(1+std::exp(-Sum));
			if (Measure)
			{
				Result.Score[N]=Score;
				if ((Score>=.5)==G.Trap) ++Result.Correct;
				continue;
			}
			const double Error=Score-G.Trap;
			for (int J=0; J<=Features; ++J) Gradient[J]+=Error*F[J];
			for (int J=0; J<Width; ++J)
				for (int K=0; K<3; ++K) Back[J][K]+=Error*Output[J]*(1-F[J]*F[J])*X[K];
		}
		for (int J=0; J<=Features; ++J) Output[J]-=.125*Gradient[J];
		for (int J=0; J<Width; ++J)
			for (int K=0; K<3; ++K) Layer[J][K]-=.125*Back[J][K];
	}
	return Result;
}
}
