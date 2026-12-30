#include "VaultRules.h"
#include <cassert>
#include <iostream>
#include <set>

int main()
{
	using namespace Vault;
	for (bool Mirror : {false,true})
	{
		std::set<int> Front{0};
		for (int Row=0; Row<3; ++Row)
		{
			std::set<int> Next;
			for (int Lane=-1; Lane<=1; ++Lane)
			{
				const auto Gem=AtlasTrial::Readings[Reading(Row,Lane,Mirror)];
				assert(Safe(Row,Lane,Mirror)==((Gem.Left>.5)==(Gem.Right>.5)));
				assert(Footing(Start+(Row+.5)*Pitch,Lane*Pitch,Row,Mirror)==(Gem.Trap ? Fault : Advance));
				if (!Gem.Trap && Front.count(Lane)) Next.insert(Lane);
			}
			for (int Lane : {-1,0,1,0,-1})
				if (Safe(Row,Lane,Mirror) && (Next.count(Lane-1)||Next.count(Lane+1))) Next.insert(Lane);
			assert(!Next.empty());
			Front=Next;
		}
		assert(Footing(End,0,2,Mirror)==Fault && Footing(End,0,3,Mirror)==Finish);
		assert(Footing(Start+Pitch,0,0,Mirror)==Fault);
	}
	const auto Linear=AtlasTrial::Train(0), Learned=AtlasTrial::Train(2);
	for (int I=0; I<8; ++I)
	{
		bool Trap=AtlasTrial::Readings[I].Trap;
		assert(Miss(Linear,I,Trap)>=0 && Miss(Learned,I,Trap)==-1 && Miss(Learned,I,!Trap)==I);
	}
	assert(Valid(Swing,0,4,-1,0,false,false));
	assert(Valid(Bench,3,7,3,1,false,false));
	assert(!Valid(Crossing,3,4,-1,1,false,false));
	assert(!Valid(LastSwing,1,5,-1,2,false,false));
	assert(!Valid(Victory,3,5,-1,2,false,false));
	assert(Valid(Victory,3,5,-1,2,true,false));
	assert(!Valid(Swing,0,4,-1,0,false,true));
	Charge C;
	C.Earn(Charge::Spark); C.Earn(Charge::Spark); assert(!C.Spend());
	C.Earn(Charge::Cover); assert(C.Spend() && !C.Spend());
	for (int Y=-900; Y<=900; ++Y)
	{
		double T=Fraction(50,Y,2000);
		assert(T>0 && T<1 && Intersects(T-.1,T+.1,T) && !Intersects(T-.25,T-.11,T));
	}
	std::cout<<"M6_CORE_OK reachable mirrored paths, fixed plates, eight ward pairs, invalid checkpoints, Resonance and sweep\n";
}
