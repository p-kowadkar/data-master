#include "ArchiveRules.h"
#include "BellScript.h"
#include <cassert>
#include <iostream>
#include <iomanip>
#include <string>

int main()
{
	using namespace AtlasTrial;
	const std::string Logic="    if i >= limit:\n        print('jump')\n    else:\n        print('walk')";
	const std::string Solution="for i in range(count):\n"+Logic;
	const std::string Floor="if heat >= 5:\n    print('jump')\nelse:\n    print('walk')";
	for (int N=0; N<6; ++N)
	{
		assert(Check(Ring,Solution,N).Status==Outcome::Pass);
		assert(Check(Ring,"for i in range(4):\n"+Logic,N).Status==Outcome::Length);
		assert(Check(Ring,"for i in range(4):\n    print('jump')",N).Status==Outcome::Length);
		const auto Miss = Check(Ring,"for i in range(count):\n    if i > limit:\n        print('jump')\n    else:\n        print('walk')",N);
		assert(Miss.Status==Outcome::Boundary && Miss.Input.Limit==Miss.Index);
		assert(Check(Prism,Floor,N).Status==Outcome::Pass);
		const auto Hot=Check(Prism,"if heat > 5:\n    print('jump')\nelse:\n    print('walk')",N);
		assert(Hot.Status==Outcome::Boundary && Hot.Input.Limit==5);
		assert(Check(Loops,"for i in range(count):\n    cast('chime')",N).Status==Outcome::Pass);
		assert(Check(Loops,"for i in range(3):\n    cast('chime')",N).Status==Outcome::Length);
	}
	assert(Check(Ring,"for i in range(count):\n    print('skip')",0).Status==Outcome::Invalid);
	assert(Check(Ring,"for i in range(count):\n    cast('chime')",0).Status==Outcome::Invalid);
	assert(Check(Prism,"if limit > 5:\n    print('jump')",0).Status==Outcome::Invalid);
	assert(Check(Prism,"if i > 5:\n    print('jump')",0).Status==Outcome::Invalid);
	assert(BellScript::Evaluate(Solution,4).Error);
	assert(std::string(Check(Ring,Solution,3).Trace.data())=="WW");
	for (const auto& R: Demands)
	{
		const auto Out=BellScript::Steps(Solution,R.Count,R.Limit);
		std::cout<<"duel "<<R.Count<<" "<<R.Limit<<' ';
		for (char C : Out.Text) if (C) std::cout<<(C=='\n' ? ' ' : C);
		std::cout<<'\n';
	}
	for (int H: Heat) std::cout<<"floor "<<H<<" "<<BellScript::HeatStrip(Floor,H).Text.data();
	for (int N=0; N<4; ++N) std::cout<<"swarm "<<Chimes[N]<<" "<<Check(Loops,"for i in range(count):\n    cast('chime')",N).Emitted<<'\n';
	for (int Width=0; Width<=4; ++Width)
	{
		const auto Model=Train(Width);
		if (Width==2) assert(Model.Correct==8);
		for (int I=0; I<8; ++I)
		{
			const auto G=Readings[I];
			std::cout<<"ward "<<Width<<" "<<I<<" "<<G.Left<<" "<<G.Right<<" "<<G.Trap<<" "<<std::setprecision(17)<<Model.Score[I]<<'\n';
		}
	}
}
