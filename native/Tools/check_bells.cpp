#include "BellScript.h"
#include <cassert>
#include <chrono>
#include <iostream>
#include <string>
using namespace BellScript;

int main(int argc, char** argv)
{
	if (argc == 2)
	{
		std::string Source;
		for (char C; Source.size() <= MaxSource && std::cin.get(C); ) Source += C;
		const auto Out = Evaluate(Source, std::stoi(argv[1]));
		if (Out.Error) { std::cout << "error " << Out.Line; return 0; }
		std::cout << Out.Pulses << "\n" << Out.Text.data();
		return 0;
	}
	const std::string Good = "for i in range(count):\n    cast(\"chime\")";
	auto Before = std::chrono::steady_clock::now();
	auto Out = Evaluate(Good, 3);
	auto First = std::chrono::steady_clock::now();
	assert(Out.ValidFor(3));
	for (int N=0; N<10000; ++N)
		assert(Evaluate(Good, N%6+1).ValidFor(N%6+1));
	auto End = std::chrono::steady_clock::now();
	Out.Events[1] = Action::None;
	assert(!Out.ValidFor(3));
	Out = Evaluate(Good, 3);
	Out.Events[11] = Action::Chime;
	assert(!Out.ValidFor(3));
	assert(!Evaluate(Good, 7).ValidFor(7));
	assert(!Evaluate(Good, 0).ValidFor(0));
	assert(!Evaluate(Good, 3).ValidFor(4));
	assert(Evaluate(Good + std::string(MaxSource-Good.size(),' '),3).ValidFor(3));
	assert(Evaluate(Good + std::string(MaxSource-Good.size()+1,' '),3).Error);
	assert(!Evaluate("for i in range(1):\n    print('" + std::string(159,'x') + "')",3).Error);
	assert(Evaluate("for i in range(1):\n    print('" + std::string(160,'x') + "')",3).Error);
	std::string Deep = "for i in range(12):";
	for (int N=0; N<11; ++N) Deep += "\n    print('')";
	auto Excess = Evaluate(Deep, 4);
	assert(Excess.Error && Excess.Text[0] == 0 && Excess.Pulses == 0);
	std::cout << "BELLS_CORE_OK first_us=" << std::chrono::duration<double, std::micro>(First-Before).count()
		<< " repeat_us=" << std::chrono::duration<double, std::micro>(End-First).count()/10000
		<< " result_bytes=" << sizeof(Result) << "\n";
}
