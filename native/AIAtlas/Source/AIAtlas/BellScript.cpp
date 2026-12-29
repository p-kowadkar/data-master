#include "BellScript.h"
#include <charconv>

namespace BellScript
{
namespace
{
using View = std::string_view;

struct Reader
{
	View Rest;
	int Boundary = -1, Heat = -1;

	void Spaces()
	{
		while (!Rest.empty() && Rest.front() == ' ') Rest.remove_prefix(1);
	}

	bool Take(View Token)
	{
		Spaces();
		if (Rest.substr(0, Token.size()) != Token) return false;
		Rest.remove_prefix(Token.size());
		return true;
	}

	bool Finished()
	{
		Spaces();
		return Rest.empty();
	}

	bool Word(View Token)
	{
		if (!Take(Token)) return false;
		return !Rest.empty() && Rest.front() == ' ';
	}

	bool Integer(int& Number, bool AllowIndex)
	{
		if (Heat >= 0 && Take("heat")) { Number = Heat; return true; }
		if (Boundary >= 0 && Take("limit")) { Number = Boundary; return true; }
		if (Heat < 0 && Take("count")) { Number = -1; return true; }
		if (Heat < 0 && AllowIndex && Take("i")) { Number = -2; return true; }
		if (Rest.empty() || Rest.front() < '0' || Rest.front() > '9') return false;
		const auto Value = std::from_chars(Rest.data(), Rest.data()+Rest.size(), Number);
		if (Value.ec != std::errc{} || Number > MaxTrips) return false;
		if (Rest.front() == '0' && Value.ptr != Rest.data()+1) return false;
		Rest.remove_prefix(Value.ptr - Rest.data());
		return true;
	}

	bool Literal(View& Value)
	{
		Spaces();
		if (Rest.empty() || (Rest.front() != '"' && Rest.front() != '\'')) return false;
		const char Quote = Rest.front();
		Rest.remove_prefix(1);
		const auto End = Rest.find(Quote);
		if (End == View::npos) return false;
		Value = Rest.substr(0, End);
		Rest.remove_prefix(End+1);
		return Value.find('\\') == View::npos;
	}
};

enum class Kind { If, Else, Chime, Print, PrintNumber };

struct Instruction
{
	int Line = 0;
	int Indent = 0;
	Kind Op = Kind::Chime;
	int Left = 0, Right = 0;
	View Compare, Text;
};

int Resolve(int Value, int Count, int Index)
{
	return Value == -1 ? Count : Value == -2 ? Index : Value;
}

bool Test(const Instruction& Op, int Count, int Index)
{
	const int A = Resolve(Op.Left, Count, Index), B = Resolve(Op.Right, Count, Index);
	if (Op.Compare == "==") return A == B;
	if (Op.Compare == "!=") return A != B;
	if (Op.Compare == ">=") return A >= B;
	if (Op.Compare == "<=") return A <= B;
	if (Op.Compare == "<") return A < B;
	return A > B;
}

Result Fail(int Line, const char* Error)
{
	Result Out;
	Out.Error = Error;
	Out.Line = Line;
	return Out;
}
}

bool Result::ValidFor(int Count) const
{
	if (Error || Count < 1 || Count > MaxTargets || Pulses != Count ||
		Trips < 0 || Trips > MaxTrips || Steps < Pulses || Steps > MaxSteps ||
		Text[MaxText] != 0) return false;
	for (int N = 0; N < MaxTrips; ++N)
		if (Events[N] != (N < Count ? Action::Chime : Action::None)) return false;
	return true;
}

static Result Execute(View Source, int Count, int Boundary, int Heat)
{
	if (Source.size() > MaxSource) return Fail(1, "Use at most 300 characters.");
	if (Count < 1 || Count > MaxTargets) return Fail(1, "The rack needs 1 to 6 bells.");
	std::array<Instruction, 24> Code{};
	int Size = 0, Line = 0, Trips = Heat >= 0 ? 1 : -1;
	bool NeedsBody = false, AllowElse = false, InsideBranch = false;
	while (!Source.empty())
	{
		++Line;
		const auto Newline = Source.find('\n');
		View Row = Source.substr(0, Newline);
		Source = Newline == View::npos ? View{} : Source.substr(Newline+1);
		if (!Row.empty() && Row.back() == '\r') Row.remove_suffix(1);
		for (char C : Row)
			if (C < 32 || C > 126) return Fail(Line, "Use plain text and spaces for indentation.");
		Reader R{Row, Boundary, Heat};
		R.Spaces();
		if (R.Rest.empty()) continue;
		const int Indent = static_cast<int>(Row.size() - R.Rest.size()) + (Heat >= 0 ? 4 : 0);
		if (Trips < 0)
		{
			int Limit = 0;
			if (Indent || !R.Word("for") || !R.Word("i") || !R.Word("in") || !R.Take("range") ||
				!R.Take("(") || !R.Integer(Limit, false) || !R.Take(")") || !R.Take(":") || !R.Finished())
				return Fail(Line, "Start with for i in range(count): or use a number from 0 to 12.");
			Trips = Resolve(Limit, Count, 0);
			continue;
		}
		if (Size == static_cast<int>(Code.size())) return Fail(Line, "Too many statements.");
		if (Indent != 4 && Indent != 8) return Fail(Line, "Indent by four spaces per level.");
		if (NeedsBody && Indent != 8) return Fail(Line, "Indent the condition body by eight spaces.");
		if (Indent == 8 && !InsideBranch) return Fail(Line, "Only a condition may have this indent.");
		auto& Op = Code[Size++];
		Op.Line = Line;
		Op.Indent = Indent;
		NeedsBody = false;
		if (Indent == 4 && R.Word("if"))
		{
			Op.Op = Kind::If;
			if (!R.Integer(Op.Left, true)) return Fail(Line, "Use the station input or a small integer.");
			for (View Sign : {"==", "!=", "<=", ">=", "<", ">"})
				if (R.Take(Sign)) { Op.Compare = Sign; break; }
			if (Op.Compare.empty() || !R.Integer(Op.Right, true) || !R.Take(":") || !R.Finished())
				return Fail(Line, "Use an integer comparison and end with a colon.");
			InsideBranch = NeedsBody = AllowElse = true;
			continue;
		}
		if (Indent == 4 && AllowElse && R.Take("else"))
		{
			if (!R.Take(":") || !R.Finished()) return Fail(Line, "Expected else followed by a colon.");
			Op.Op = Kind::Else;
			NeedsBody = InsideBranch = true;
			AllowElse = false;
			continue;
		}
		if (Indent == 4) InsideBranch = AllowElse = false;
		if (Heat < 0 && Boundary < 0 && R.Take("cast"))
		{
			if (!R.Take("(") || !R.Literal(Op.Text) || Op.Text != "chime")
				return Fail(Line, "The rack accepts only cast(\"chime\").");
		}
		else if (R.Take("print") && R.Take("("))
		{
			R.Spaces();
			if (!R.Rest.empty() && (R.Rest.front() == '"' || R.Rest.front() == '\''))
			{
				if (!R.Literal(Op.Text)) return Fail(Line, "Use a closed string without escapes.");
				Op.Op = Kind::Print;
			}
			else if (R.Integer(Op.Left, true)) Op.Op = Kind::PrintNumber;
			else return Fail(Line, "Print a quoted word, count, i or a number.");
		}
		else return Fail(Line, "Use cast, print or an if condition inside one loop.");
		if (!R.Take(")") || !R.Finished()) return Fail(Line, "Close the call and keep one statement per line.");
	}
	if (Trips < 0 || Size == 0 || NeedsBody) return Fail(Line+1, "An indented loop or condition body is missing.");

	Result Out;
	Out.Trips = Trips;
	int Used = 0;
	for (int I = 0; I < Trips; ++I)
	{
		bool Active = true;
		for (int N = 0; N < Size; ++N)
		{
			const auto& Op = Code[N];
			if (++Out.Steps > MaxSteps) return Fail(Op.Line, "The loop exceeded 128 steps.");
			if (Op.Op == Kind::If) { Active = Test(Op, Count, I); continue; }
			if (Op.Op == Kind::Else) { Active = !Active; continue; }
			if (Op.Indent == 8 && !Active) continue;
			if (Op.Op == Kind::Chime)
			{
				if (Out.Pulses == MaxTrips) return Fail(Op.Line, "Practice allows at most 12 chimes.");
				Out.Events[Out.Pulses++] = Action::Chime;
				continue;
			}
			View Text = Op.Text;
			char Digits[4];
			if (Op.Op == Kind::PrintNumber)
			{
				const auto Value = std::to_chars(Digits, Digits+4, Resolve(Op.Left, Count, I));
				Text = View(Digits, Value.ptr-Digits);
			}
			if (Text.size()+1 > static_cast<size_t>(MaxText-Used)) return Fail(Op.Line, "Printed text exceeds 160 characters.");
			for (char C : Text) Out.Text[Used++] = C;
			Out.Text[Used++] = '\n';
		}
	}
	return Out;
}

Result Evaluate(View Source, int Count) { return Execute(Source, Count, -1, -1); }
Result Steps(View Source, int Count, int Limit)
{
	if (Limit < 0 || Limit > MaxTrips) return Fail(1, "Limit outside the ring.");
	return Execute(Source, Count, Limit, -1);
}
Result HeatStrip(View Source, int Heat)
{
	if (Heat < 0 || Heat > MaxTrips) return Fail(1, "Heat outside the strip.");
	return Execute(Source, 1, -1, Heat);
}
}
