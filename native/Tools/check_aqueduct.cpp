#include "AqueductRules.h"
#include <cassert>
#include <iostream>

int main()
{
	using namespace Flood;
	Water W;
	std::array<Conductor,Nodes> Line{};
	for (int I=0; I<Nodes; ++I) Line[I]={{1000.+I*230,0},true};
	auto Open=[](int,int){return true;};
	auto P=Discharge(W,Line,0,Open);
	assert(P.Count==3 && P.Id[0]==0 && P.Id[1]==1 && P.Id[2]==2);
	assert(Discharge(W,Line,0,[](int,int){return false;}).Count==1);
	assert(Discharge(W,Line,-1,Open).Count==0);
	auto Fork=Line;
	Fork[1].At={1150,-300};
	Fork[2].At={1150,300};
	Fork[3].Active=Fork[4].Active=false;
	auto Branch=Discharge(W, Fork, 0, Open);
	assert(Branch.Count==3 && Branch.Parent[1]==0 && Branch.Parent[2]==0);
	Line[0].Active=false;
	assert(Discharge(W,Line,0,Open).Count==0);
	Line[3].At={2340,50}; Line[4].At={2460,410};
	assert(Discharge(W,Line,3,Open).Count==1);
	W.Sluice=true;
	assert(Discharge(W,Line,3,Open).Count==2);
	W.Sluice=false; W.Rain={2340,50}; W.Left=RainTime;
	assert(Discharge(W,Line,3,Open).Count==2);
	assert(W.Pools({2800,50}) && !W.Pools({2801,50}));
	W.Left=0;
	assert(Discharge(W,Line,3,Open).Count==1);
	Imp Guard;
	Guard.Guard=true; Guard.Health=6;
	assert(Guard.Strike(Spell::Spark,false,true)==Impact::Block && Guard.Health==6);
	assert(Guard.Strike(Spell::Spark,false,false)==Impact::Stagger);
	Guard.Tick(.5f);
	assert(Guard.Strike(Spell::Spark,false,false)==Impact::Hit && Guard.Stun==0);
	assert(Guard.Strike(Spell::Arc,true,true)==Impact::Break && !Guard.Guard);
	Guard.Windup=.2f;
	assert(Guard.Strike(Spell::Echo,false,true)==Impact::Stagger && Guard.Windup==0);
	assert(Guard.Strike(Spell::Arc,false,true)==Impact::Down);
	Latches Row;
	assert(!Row.Release(0,true) && !Row.Release(1,false) && Row.Wave==0 && Row.Struck==0);
	assert(!Row.Release(1,true) && Row.Wave==0);
	for (int N : {2,5})
	{
		assert(Row.Count()==N);
		auto Pulse=BellScript::Evaluate("for i in range(count):\n    cast('chime')",N);
		auto Fixed=BellScript::Evaluate("for i in range(3):\n    cast('chime')",N);
		assert(Cost(Pulse,N)==5*N && !Cost(Fixed,N));
		assert(!Cost(Pulse,0) && !Cost(Pulse,7));
		for (int I=0; I<N; ++I) assert(Row.Release(I,true)==(I==N-1));
	}
	assert(!Row.Count() && !Row.Release(0,true) && Row.Wave==2);
	for (int N=1; N<=6; ++N)
	{
		auto Pulse=BellScript::Evaluate("for i in range(count):\n    cast('chime')",N);
		assert(Cost(Pulse,N)==N*5);
		Pulse.Events[N-1]=BellScript::Action::None;
		assert(!Cost(Pulse,N));
	}
	std::cout<<"M5_CORE_OK wet, dry, rain edge, sluice, blocked links, shield, anti-stunlock, 2/5 cages, pulse validation\n";
}
