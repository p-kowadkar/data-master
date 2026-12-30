#include "Aqueduct.h"
#include "AIAtlas.h"
#include "AIAtlasCharacter.h"
#include "BellJournal.h"
#include "StreetKit.h"
#include "Components/PointLightComponent.h"

namespace ChannelArt
{
constexpr auto Round=TEXT("Cylinder");
constexpr auto Orb=TEXT("Sphere");
constexpr auto Tip=TEXT("Cone");
const FName Bodies[]={"Runner","Scout","Sentry","Keeper"};
const FName Warnings[]={"ZoneA","ZoneB","ZoneC","ZoneD"};
const FName Marks[]={"GlyphA","GlyphB","GlyphC","GlyphD"};
const FName Runes[]={"RuneA","RuneB","RuneC","RuneD"};
const FName Frames[]={"CageA","CageB","CageC","CageD","CageE"};
const FName Lit[]={"LitA","LitB","LitC","LitD","LitE"};
const FName Links[]={"BoltA","BoltB","BoltC"};

void Rod(FStreetKit& K,FName G,const TCHAR* Dye,FVector A,FVector B,double W)
{
	K.Part(G,Dye,(A+B)*.5,{(B-A).Size()+1,W,W},TEXT("Cube"),(B-A).Rotation());
}

void Ring(FStreetKit& K,FName G,const TCHAR* Dye,FVector P,FVector U,FVector V,double W,int N=28)
{
	auto Point=[&](int I){ return P+U*FMath::Cos(I*TWO_PI/N)+V*FMath::Sin(I*TWO_PI/N); };
	for (int I=0; I<N; ++I) Rod(K,G,Dye,Point(I),Point(I+1),W);
}

void Glow(FStreetKit& K,FName G,FVector At,FLinearColor Tint,float Power,float Range)
{
	auto* L=NewObject<UPointLightComponent>(K.Stage);
	L->SetupAttachment(K.Groups[G]);
	L->SetRelativeLocation(At);
	L->SetCastShadows(false);
	L->SetIntensity(Power);
	L->SetLightColor(Tint);
	L->SetAttenuationRadius(Range);
	L->RegisterComponent();
}
}

void UAqueduct::Build()
{
	using namespace ChannelArt;
	Stage=GetWorld()->SpawnActor<AActor>();
	FStreetKit K{Stage,Groups,{}};
	K.Group("Bank",Origin());
	K.Group("Stone",{},"Bank");
	K.Group("Plants",{},"Bank");
	K.Group("Spill",{},"Bank");
	K.Group("Sluice",{},"Bank");
	K.Group("Combat",{},"Bank");
	K.Group("Rain",{},"Combat");
	FRandomStream D(779);
	auto Block=[&](FVector P,FVector Size,const TCHAR* Dye)
	{
		K.Part("Stone",Dye,P,Size);
		K.Box("Stone",P,Size*.5,true);
	};
	Block({2250,0,-112},{5400,1120,224},TEXT("basalt"));
	for (int I=-4; I<49; ++I)
		for (int J=-5; J<=5; ++J)
		{
			const double X=I*100.+50,Y=J*100.;
			K.Part("Stone",D.RandRange(0,3) ? TEXT("granite") : TEXT("basalt"),{X,Y,-3},{97,97,10});
			if (D.FRand()<.14) K.Part("Plants",TEXT("jade"),{X,Y,2},{64,89,4},Orb);
		}
	// Uniform tread heights let the existing walker, dodge and cameras use either bank.
	for (int End : {0,1})
	{
		double X=End ? 4470 : 30;
		Block({X,-821,-85},{790,660,170},TEXT("granite"));
		for (int I=0; I<12; ++I)
		{
			double Rise=(I+1)*30., Step=End ? 4140-I*63. : 360+I*63.;
			Block({Step,-935,Rise-200},{63,404,400},TEXT("basalt"));
			K.Part("Stone",TEXT("vellum"),{Step,-935,Rise+1},{7,390,2});
			K.Part("Plants",TEXT("moss"),{Step,-1121,Rise+4},{63,55,9});
		}
	}
	Block({2250,-935,284},{2330,404,152},TEXT("granite"));
	for (int I=0; I<14; ++I)
	{
		double X=1150.+169*I;
		K.Part("Stone",TEXT("stone"),{X,-935,359},{165,399,6});
		for (double Y : {-1124.,-746.})
		{
			K.Part("Stone",TEXT("cedar"),{X,Y,419},{19,19,118});
			K.Part("Stone",TEXT("gold"),{X,Y,479},{28,28,13});
			K.Part("Stone",TEXT("sun"),{X,Y,502},{18,18,36},Round);
		}
	}
	for (double Y : {-1124.,-746.})
		Block({2250,Y,435},{2310,17,17},TEXT("cedar"));
	for (double X : {1520.,2220.,3020.})
		K.Part("Stone",TEXT("basalt"),{X,-935,-105},{220,360,650});
	for (int I=0; I<10; ++I)
	{
		double X=I*427.+210;
		Block({X,542,46},{275,36,92},TEXT("granite"));
		K.Part("Plants",TEXT("moss"),{X,542,94},{272,45,13});
		if (I>0 && I<9) Block({X,-540,50},{283,37,100},TEXT("granite"));
	}
	for (const auto& P : {FVector(654,402,89),FVector(1875,-323,82),FVector(2975,458,71)})
	{
		Block(P,{131,160,2*P.Z},TEXT("granite"));
		K.Part("Plants",TEXT("jade"),{P.X,P.Y,P.Z*2},{151,168,18});
	}
	K.Part("Spill",TEXT("shallows"),{1200,0,3},{1000,840,4});
	K.Part("Sluice",TEXT("shallows"),{2185,172.5,3.4},{1070,655,4});
	for (int I=0; I<202; ++I)
	{
		double X=D.FRandRange(730,2680),Y=X<=1700 ? D.FRandRange(-395,395) : D.FRandRange(-131,476);
		K.Part(X<=1700 ? "Spill" : "Sluice",I%4 ? TEXT("torrent") : TEXT("ripple"),
			{X,Y,6},{6,D.FRandRange(15,93),1},Orb);
		if (I%3==0) K.Part("Stone",TEXT("basalt"),{X,Y,3},{67,48,13},Orb);
	}
	K.Part("Rain",TEXT("torrent"),{0,0,6},{920,920,3},Round);
	Ring(K,"Rain",TEXT("sparkle"),{0,0,9},{460,0,0},{0,460,0},6);
	K.Group("Drops",{},"Rain");
	for (int I=0; I<87; ++I)
	{
		double A=D.FRand()*TWO_PI, R=D.FRandRange(30,442);
		K.Part("Drops",TEXT("ripple"),{R*FMath::Cos(A),R*FMath::Sin(A),D.FRandRange(100,374)},{2,2,39});
	}
	for (int I=0; I<12; ++I)
		K.Part("Rain",TEXT("linen"),{(I-6)*47.,I%2 ? 12. : -12.,10},{33,16,2},Orb);
	Ruins(K);
	Actors(K);
	UE_LOG(LogAIAtlas,Display,TEXT("M5_KIT pieces=%d batches=%d"),K.Pieces,K.Batches.Num());
}

void UAqueduct::Ruins(FStreetKit& K)
{
	using namespace ChannelArt;
	FRandomStream D(137);
	K.Part("Stone",TEXT("shallows"),{2000,0,-836},{19500,21000,28});
	for (int Side : {-1,1})
	{
		const double Y=Side==1 ? 1630 : -2110;
		for (int I=-1; I<=6; ++I)
		{
			double X=I*987.;
			double Top=Side>0 ? 612 : 945;
			K.Part("Stone",TEXT("basalt"),{X,Y,Top-780},{274,348,1560});
			K.Part("Stone",TEXT("granite"),{X,Y,Top},{333,397,93});
			for (int J=0; J<13; ++J)
			{
				if (I==3 && Side>0 && J>3 && J<10) continue;
				double A=(J+.5)*PI/13;
				K.Part("Stone",J%2 ? TEXT("basalt") : TEXT("granite"),
					{X+493+483*FMath::Cos(A),Y,Top+483*FMath::Sin(A)},{122,337,220},
					TEXT("Cube"),FRotator(-A*180/PI+90,0,0));
			}
			if (I==3 && Side>0) continue;
			K.Part("Stone",TEXT("granite"),{X+493,Y,Top+600},{988,377,130});
			K.Part("Plants",TEXT("moss"),{X+493,Y,Top+674},{987,378,28});
			for (int J=0; J<14; ++J)
			{
				double L=D.FRandRange(28,308);
				K.Part("Plants",J%2 ? TEXT("jade") : TEXT("pine"),
					{X+D.FRandRange(0,956),Y-Side*200,Top+682-L/2},{D.FRandRange(15,51),40,L},Orb);
			}
			K.Part("Stone",TEXT("torrent"),{X+446,Y+Side*265,Top-208},{165,46,1690});
			for (int J=0; J<9; ++J) K.Part("Stone",TEXT("ripple"),
				{X+D.FRandRange(380,518),Y+Side*225,Top+D.FRandRange(-640,313)},{9,7,622});
		}
		for (int I=0; I<28; ++I)
		{
			double X=D.FRandRange(-1500,6300), Z=D.FRandRange(301,1360);
			double TY=Side*D.FRandRange(1800,2800);
			if (I<5) { TY=Side*(Side==1 ? 1060. : 1470.); X=I*1320.-330; }
			K.Part("Stone",TEXT("cedar"),{X,TY,Z*.5-360},{177,193,Z+828},Round,FRotator(0,0,Side*6));
			for (int J=0; J<6; ++J)
			{
				FVector Leaf(X+D.FRandRange(-390,390),TY+D.FRandRange(-405,405),Z+D.FRandRange(-66,261));
				Rod(K,"Stone",TEXT("cedar"),{X,TY,Z-399},Leaf,47);
				K.Part("Plants",J%3==0 ? TEXT("pine") : J%3==1 ? TEXT("jade") : TEXT("moss"),
					Leaf,{586,535,380},Orb);
			}
		}
		for (int I=0; I<80; ++I)
		{
			double X=D.FRandRange(-390,4700), YP=Side*D.FRandRange(505,628);
			if (Side<0 && (X<525 || X>3900)) continue;
			for (int J=-1; J<=1; ++J)
				K.Part("Plants",J==1 ? TEXT("moss") : TEXT("jade"),{X+J*12,YP,46},{17,25,D.FRandRange(60,170)},Orb,FRotator(24*J,11,10));
			if (I%3==0) K.Part("Plants",TEXT("vellum"),{X,YP,116},{11,11,17},Orb);
		}
	}
	for (int I=0; I<31; ++I)
	{
		const double H=D.FRandRange(2250,5150),X=D.FRandRange(6720,11400),Y=D.FRandRange(-10200,10200);
		K.Part("Stone",TEXT("basalt"),{X,Y,H/2-960},{3650,4200,H},Tip);
		K.Part("Plants",TEXT("pine"),{X,Y,H*.28-960},{4100,4620,H*.68},Tip);
		K.Part("Stone",TEXT("mist"),{X,Y,H*.924-952},{596,715,H*.155},Tip);
	}
	for (int I=0; I<16; ++I)
	{
		double X=D.FRandRange(-500,4700), Y=D.FRandRange(-590,590);
		K.Part("Plants",TEXT("sun"),{X,Y,D.FRandRange(96,384)},FVector(6),Orb);
	}

	// The ivy bridge frames the wheel and breaks the long sightline into two fights.
	for (double X : {1730.,3930.})
	{
		for (int I=0; I<19; ++I)
		{
			double A=(I+.5)*PI/19;
			FVector At(X,665*FMath::Cos(A),291+665*FMath::Sin(A));
			K.Part("Stone",I%4==0 ? TEXT("basalt") : TEXT("granite"),At,{184,133,182},
				TEXT("Cube"),FRotator(0,0,90-A*180/PI));
			if (I%3) K.Part("Plants",I%2 ? TEXT("jade") : TEXT("moss"),
				At+FVector(-97,0,-66),{32,83,D.FRandRange(102,318)},Orb);
		}
		for (int S : {-1,1})
		{
			for (int I=-5; I<3; ++I)
				K.Part("Stone",I%2 ? TEXT("granite") : TEXT("basalt"),{X,S*667.,I*111.+26},{196,198,109});
			K.Part("Stone",TEXT("basalt"),{X,S*667.,308},{245,238,66});
			K.Part("Plants",TEXT("moss"),{X,S*667.,347},{253,246,21});
			for (int J=0; J<20; ++J)
			{
				const double Z=D.FRandRange(40,529), Y=S*(563.+D.FRandRange(0,152));
				K.Part("Plants",J%2 ? TEXT("pine") : TEXT("jade"),{X-102,Y,Z},{33,35,92},Orb);
			}
		}
	}
	K.Group("Wheel",{2460,792,325},"Bank");
	for (double Y : {-88.,88.})
	{
		Ring(K,"Wheel",TEXT("cedar"),{0,Y,0},{369,0,0},{0,0,369},39,36);
		Ring(K,"Wheel",TEXT("bronze"),{0,Y,0},{315,0,0},{0,0,315},17,36);
	}
	for (int I=0; I<18; ++I)
	{
		const auto R=FRotator(I*20,0,0);
		K.Part("Wheel",TEXT("cedar"),R.RotateVector({172,0,0}),{350,29,28},TEXT("Cube"),R);
		K.Part("Wheel",TEXT("bronze"),R.RotateVector({364,0,0}),{98,203,25},TEXT("Cube"),R);
	}
	K.Part("Wheel",TEXT("gold"),{0,0,0},{133,133,247},Round,FRotator(0,0,90));
	for (int I=0; I<8; ++I)
		K.Part("Stone",I%3 ? TEXT("torrent") : TEXT("ripple"),{2800.+I*23,948,100},{29,52,1662});
	K.Part("Stone",TEXT("basalt"),{2460,410,74},{118,100,148});
	K.Part("Stone",TEXT("bronze"),{2460,410,144},{152,127,30});
	K.Part("Stone",TEXT("sparkle"),{2460,410,195},{85,85,85},TEXT("Cube"),FRotator(45,20,37));
	Glow(K,"Stone",{2370,361,237},FLinearColor(.05,.76,1),3100,590);

	for (int S : {-1,1})
	{
		K.Part("Stone",TEXT("basalt"),{4810,S*320.,288},{223,210,576});
		K.Part("Stone",TEXT("bronze"),{4810,S*320.,575},{280,240,72});
		for (double X : {167.,1640.,3020.,4170.})
		{
			const FVector O(X,S*517.,0);
			K.Part("Stone",TEXT("basalt"),O+FVector(0,0,68),{78,78,136});
			K.Part("Stone",TEXT("sun"),O+FVector(0,0,169),{44,44,73},Round);
			K.Part("Stone",TEXT("cedar"),O+FVector(0,0,229),{123,123,67},Tip);
		}
	}
	K.Part("Stone",TEXT("midnight"),{4850,0,291},{95,515,582});
	K.Box("Stone",{4820,0,302},{76,530,302},true);
	K.Part("Stone",TEXT("bronze"),{4810,0,628},{259,941,89});
	Ring(K,"Stone",TEXT("iris"),{4775,0,301},{0,180,0},{0,0,243},28);
	for (int S : {-1,1})
		Ring(K,"Stone",TEXT("lilac"),{4760,S*78.,289},{0,54,0},{0,0,54},10);
}

void UAqueduct::Actors(FStreetKit& K)
{
	using namespace ChannelArt;
	for (int I=0; I<Flood::Imps; ++I)
	{
		const FName G=Bodies[I];
		K.Group(G,{},"Combat");
		K.Group(Marks[I],{0,0,181},G);
		K.Group(Runes[I],{0,0,181},G);
		Rod(K,Marks[I],TEXT("sparkle"),{0,-14,0},{0,14,0},6);
		Rod(K,Runes[I],TEXT("flame"),{0,0,-9},{0,0,12},7);
		K.Part(Runes[I],TEXT("sun"),{0,0,-20},FVector(7),Orb);
		K.Group(Warnings[I],{},"Combat");
		Ring(K,Warnings[I],TEXT("flame"),{0,0,14},{128,0,0},{0,128,0},7);
		Ring(K,Warnings[I],TEXT("sun"),{0,0,15},{112,0,0},{0,112,0},3);
		K.Part(G,TEXT("coal"),{0,0,73},{56,63,84},Orb);
		K.Part(G,TEXT("copper"),{8,0,85},{57,73,49},Orb);
		K.Part(G,TEXT("gold"),{32,0,87},{17,19,19},TEXT("Cube"),FRotator(45,0,0));
		K.Part(G,TEXT("coal"),{7,0,120},{74,91,76},Orb);
		K.Part(G,TEXT("copper"),{3,0,139},{77,90,48},Orb);
		K.Part(G,TEXT("bronze"),{41,0,135},{12,15,57},Tip);
		for (int S : {-1,1})
		{
			K.Part(G,TEXT("flame"),{41,S*16.,117},{11,23,13},Orb,FRotator(0,0,-S*18));
			K.Part(G,TEXT("sun"),{44,S*15.,118},{7,9,9},Orb);
			K.Part(G,TEXT("bronze"),{4,S*52.,143},{30,30,81},Tip,FRotator(-20,0,-S*45));
			K.Part(G,TEXT("coal"),{-1,S*47.,107},{25,23,65},Tip,FRotator(-33,0,-S*64));
			Rod(K,G,TEXT("coal"),{0,S*24.,82},{21,S*57.,58},18);
			K.Part(G,TEXT("copper"),{13,S*40.,90},{42,31,36},Orb);
			K.Part(G,TEXT("bronze"),{23,S*59.,61},{27,25,23},Orb);
			Rod(K,G,TEXT("coal"),{0,S*14.,53},{S*12.,S*26.,17},17);
			K.Part(G,TEXT("copper"),{S*12.+6,S*27.,12},{39,28,23},Orb);
		}
		Rod(K,G,TEXT("copper"),{-10,0,55},{-75,49,79},9);
		K.Part(G,TEXT("flame"),{-77,48,93},{25,24,43},Tip);
		auto* Box=K.Box(G,{0,0,86},{47,52,78});
		Targets.Add(Box);
		if (I==3)
		{
			K.Group("Bastion",{58,0,90},G);
			K.Part("Bastion",TEXT("bronze"),{0,0,0},{19,145,146},Orb);
			K.Part("Bastion",TEXT("ink"),{6,0,0},{15,122,120},Orb);
			K.Part("Bastion",TEXT("gold"),{18,0,0},{21,49,49},TEXT("Cube"),FRotator(0,0,45));
		}
	}
	Targets.Add(K.Box("Stone",{2460,410,144},{72,63,110}));
	for (int I=0; I<5; ++I)
	{
		FName G=Frames[I];
		K.Group(G,{},"Bank");
		K.Part(G,TEXT("cedar"),{0,0,286},{9,9,398});
		for (int S : {-1,1})
		{
			K.Part(G,TEXT("bronze"),{0,0,S*81.},{119,119,16},Round);
			for (int T : {-1,1}) K.Part(G,TEXT("cedar"),{S*40.,T*40.,0},{9,9,165});
		}
		K.Part(G,TEXT("gold"),{-57,0,0},{24,56,56},TEXT("Cube"),FRotator(0,0,45));
		K.Group(Lit[I],{-72,0,0},G);
		K.Part(Lit[I],TEXT("sparkle"),{0,0,0},FVector(44),Orb);
		Locks.Add(K.Box(G,{0,0,0},{69,61,89}));
	}
	K.Part("Stone",TEXT("cedar"),{3330,0,568},{72,1320,54});
	for (int D : {-1,1}) K.Part("Stone",TEXT("cedar"),{3330,D*601.,216},{55,59,721});
	K.Group("Courier",{},"Bank");
	K.Part("Courier",TEXT("teal"),{0,0,3},{61,78,86},Orb);
	K.Part("Courier",TEXT("peach"),{0,0,53},{48,53,53},Orb);
	K.Part("Courier",TEXT("roof"),{0,0,75},{59,67,28},Orb);
	K.Part("Courier",TEXT("vellum"),{-32,0,7},{15,41,30});
	for (int D : {-1,1})
	{
		K.Part("Courier",TEXT("ink"),{-23,D*10.,53},FVector(6),Orb);
		K.Part("Courier",TEXT("cedar"),{0,D*17.,-51},{22,22,53});
		K.Part("Courier",TEXT("gold"),{-8,D*39.,4},{19,17,52},Round);
	}
	for (int I=0; I<3; ++I)
	{
		FName G=Links[I];
		K.Group(G,{},"Combat");
		// Orient the whole polyline between moving endpoints. Preserve thickness along Y and Z.
		auto Point=[](int J){ return FVector(J*50.,J==0 || J==10 ? 0 : (J%2 ? 9. : -10.),J==0 || J==10 ? 0 : (J%3-1)*15.); };
		for (int J=0; J<10; ++J)
		{
			Rod(K,G,TEXT("arc"),Point(J),Point(J+1),I==0 ? 2.3 : 5.5);
			if (J==3 || J==7) Rod(K,G,TEXT("sparkle"),Point(J),Point(J)+FVector(40,38,-32),2);
		}
		Glow(K,G,{464,0,55},FLinearColor(.06,.52,1),9800,406);
	}
}

void UAqueduct::Beam(int Index,FVector A,FVector B,float Time)
{
	Traces[Index][0]=A;
	Traces[Index][1]=B;
	Flash[Index]=Time;
}

void UAqueduct::Animate(float Dt)
{
	using namespace ChannelArt;
	const bool Reduced=State().Reduced;
	Node("Sluice")->SetVisibility(Water.Sluice,true);
	Node("Rain")->SetRelativeLocation({Water.Rain.X,Water.Rain.Y,0});
	Node("Rain")->SetVisibility(Water.Left>0,true);
	Node("Drops")->SetVisibility(Water.Left>0 && !Reduced,true);
	Node("Drops")->SetRelativeLocation({0,0,-FMath::Fmod(Clock*360,98.f)});
	Node("Wheel")->SetRelativeRotation(FRotator(State().Wheel ? Clock*(Reduced ? 5 : 28) : 0,0,0));
	for (int I=0; I<Flood::Imps; ++I)
	{
		const auto& E=Enemies[I];
		const auto& B=E.Body;
		const double Jump=Reduced ? 0 : B.Stun>0 ? 37 : FMath::Abs(FMath::Sin(Clock*4+I))*9;
		auto* Body=Node(Bodies[I]);
		Body->SetRelativeLocationAndRotation(E.At+FVector(0,0,Jump),FRotator(0,E.Yaw,!Reduced && B.Stun>0 ? (I%2 ? -19 : 25) : 0));
		Body->SetVisibility(B.Health>0,true);
		Targets[I]->SetCollisionEnabled(B.Health ? ECollisionEnabled::QueryOnly : ECollisionEnabled::NoCollision);
		Node(Marks[I])->SetVisibility(B.Health && !B.Alert,true);
		Node(Runes[I])->SetVisibility(B.Health && B.Alert,true);
		if (I==3) Node("Bastion")->SetVisibility(B.Health && B.Guard,true);
		Node(Warnings[I])->SetRelativeLocation(E.Target);
		Node(Warnings[I])->SetVisibility(B.Health && B.Windup>0,true);
	}
	for (int I=0; I<5; ++I)
	{
		Node(Frames[I])->SetRelativeLocation(CageAt(I));
		Node(Frames[I])->SetVisibility(I<Row.Count(),true);
		Locks[I]->SetCollisionEnabled(I<Row.Count() ? ECollisionEnabled::QueryOnly : ECollisionEnabled::NoCollision);
		Node(Lit[I])->SetVisibility(I<Row.Struck,true);
	}
	Node("Courier")->SetRelativeLocation(State().Courier() ? FVector(3530,327,82) : CageAt(Row.Count()/2));
	for (int I=0; I<3; ++I)
	{
		Flash[I]=FMath::Max(0.f,Flash[I]-Dt);
		auto* G=Node(Links[I]);
		G->SetVisibility(Flash[I]>0,true);
		if (Flash[I]<=0) continue;
		const auto StartPoint=Traces[I][0];
		const auto D=Traces[I][1]-StartPoint;
		G->SetRelativeLocationAndRotation(StartPoint,D.Rotation());
		G->SetRelativeScale3D(FVector(D.Size()/500,Reduced ? .55 : 1,Reduced ? .55 : 1));
	}
}
