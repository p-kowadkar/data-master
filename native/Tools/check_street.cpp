#include "StreetStory.h"
#include <algorithm>
#include <array>
#include <cassert>
#include <cstdio>

int main()
{
	using namespace Street;
	static_assert(Valid(0) && !Valid(-1) && !Valid(Scorched|Mended) && !Valid(Missing|Following));
	static_assert(!Valid(Visited|Missing) && !Valid(Drain) && !Valid(1<<17));
	int cases = 0;
	for (Flag decision : {Mended, Scorched})
	{
		std::array<Flag, 5> order{Roof, Drain, Voice, decision, Following};
		do
		{
			int32_t s = 0;
			assert(Apply(s, Visited)==Result::Unchanged && Speak(s,"moonlight")==Result::Unchanged);
			assert(Apply(s, Missing)==Result::Disappeared && Apply(s, Missing)==Result::Unchanged);
			for (Flag action : order)
			{
				if (action==Voice)
				{
					assert(Speak(s,"demon  destructo")==Result::Wrong);
					assert(Speak(s,"Ember")==Result::Wrong);
					assert(Speak(s,"demon destructo")==Result::Clue);
				}
				else if (action==Following)
				{
					assert(Speak(s,"moonlight")==Result::Called);
					assert(Speak(s,"moonlight")==Result::Dismissed && (s & Moon));
					assert(Speak(s,"moonlight")==Result::Called);
				}
				else Apply(s, action);
				if (s & Routes) Apply(s, Visited);
				assert(Valid(s));
			}
			Apply(s, decision==Mended ? Scorched : Mended);
			assert(s==(Missing|Routes|Visited|decision|Moon|Following));
			++cases;
		} while (std::next_permutation(order.begin(),order.end()));
	}
	int32_t s = 0;
	assert(Apply(s,Mended)==Result::Fixed && Valid(s));
	Apply(s,Missing);
	assert(Speak(s,"moonlight ")==Result::Wrong && Speak(s,"ember")==Result::Clue);
	assert((s & Mended) && !(s & Moon));
	printf("M3_MODEL_OK orders=%d exact words, both decisions, idempotence, invalid saves\n", cases);
}
