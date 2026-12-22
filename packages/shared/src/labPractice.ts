/**
 * Lab practice: random exam-style numericals whose answers are worked out by the same
 * deterministic engines as the Lab screens. No AI. The same topic and seed always give the same
 * question, so a set can be replayed and tested.
 */
import { analyseAc, eng } from './ac';
import { AVL_CASES, avlInsert, levelOrder } from './avl';
import { aptitudeRng } from './aptitude';
import { analyseBeam, fmtBeam } from './beam';
import { booth, cacheLayout, showSize, simulateCache } from './coa';
import { fmtHz, nyquist, pcm, shannon } from './comm';
import { infixTokens, infixToPostfix } from './exprlab';
import { bernoulli, f4, FLUIDS, pipeFlow } from './fluid';
import { buildHeap, HASH_INFO, hashInsert, type HashMethod } from './dslab';
import { editDistance, knapsack, lcs, matrixChain } from './dp';
import { crcEncode, parseCidr, subnetInfo } from './netlab';
import { allocate, effectiveAccessTime, FIT_INFO, translate, type FitAlgorithm } from './memlab';
import { analyseStress, fmtStress } from './mohr';
import { floydPath, floydWarshall, parseDirected } from './floyd';
import { huffman } from './huffman';
import { diffieHellman, gcd, modInverse, rsa } from './crypto';
import { prefixTable } from './strmatch';
import { amdahl, pipelineSpeedup, stallSpeedup } from './pipeline';
import { btreeInsertAll } from './btree';
import { lossName, tcpTrace } from './tcp';
import { kahn, parseTopo } from './toposort';
import { bin, designCounter } from './counter';
import { bellmanFord } from './bellman';
import { dft, realSamples } from './dft';
import { muxImplement } from './mux';
import { eigen } from './eigen';
import { inodeMaxFile } from './inode';
import { kmeans, showCoord } from './kmeans';
import { entropy, show3 } from './dtree';
import { knn as nearestNeighbours } from './knn';
import { classMetrics } from './confusion';
import { gradientDescent, showG } from './gradient';
import { logicTable, parseFormula, showFormula } from './proplogic';
import { analyseRelation } from './relations';
import { countWays, groupDigits, wordArrangements } from './counting';
import { euclid, factorise } from './numtheory';
import { JOIN_INFO, joinTables, type RelTable } from './joins';
import { fragmentDatagram } from './ipfrag';
import { cyk, parseCnf } from './cyk';
import { parseLp, showLp, solveLp } from './lp';
import { interpolate } from './interp';
import { q as makeQ, showQ } from './mathlab';
import { parseTm, runTm } from './turing';
import { showQueueNumber, solveQueue } from './queueing';
import { extendibleHash } from './exthash';
import { runDsu, type DsuOp } from './unionfind';
import { showVolts, solveOpamp } from './opamp';
import { solveTorsion } from './torsion';
import { solveWall } from './heat';
import { runFenwick } from './fenwick';
import { solveSecond } from './secondorder';
import { parseActivities, showTime, solveCpm } from './cpm';
import { COCOMO_MODES, cocomo } from './swmetrics';
import { RAID_LEVELS, raidProblem, solveRaid } from './raid';
import { buildTrie } from './trie';
import { showAc, solveThreePhase } from './threephase';
import { solveTransport } from './transport';
import { showSi, solveProjectile } from './projectile';
import { showPerf, solvePerf } from './cpuperf';
import { solveIndex } from './dbindex';
import { showMac, solveAloha, solveCsma } from './mac';
import { solveFlags, toSigned } from './flags';
import { LINE_SCHEMES, encodeLine, stuffBits } from './linecode';
import { showBjt, solveBjt, type BjtInput } from './bjt';
import { showFp, solveFp } from './fpoints';
import { showAxial, solveAxial } from './axial';
import { showRect, solveRectifier } from './rectifier';
import { checksumHex, solveChecksum } from './checksum';
import { showZ, solveZ } from './ztest';
import { parseT, showT, solveT } from './ttest';
import { solveJoinCost } from './joincost';
import { parsePda, runPda } from './pda';
import { gcdZg, solveZGroup, zgName } from './zgroup';
import { parseOpcodes, solveOpcodes } from './opcodes';
import { solveThin } from './thincyl';
import { parseRecovery, solveRecovery } from './recovery';
import { showUcp, solveUcp } from './ucp';
import { solveAlias } from './aliasing';
import { solveStarDelta } from './stardelta';
import { solveRipple } from './ripple';
import { solveAnova } from './anova';
import { solveIter } from './iterative';
import { solveJet } from './jet';
import { solveIo } from './iotransfer';
import { solveRtSched } from './rtsched';
import { solveShaper, tokenBurstLength } from './shaper';
import { inertiaFmt, solveInertia } from './inertia';
import { solveTwoPort } from './twoport';
import { solveClt } from './clt';
import { solvePsychro } from './psychro';
import { solveRlocus } from './rlocus';
import { binaryToGray, solveBinCodes } from './bincodes';
import { showFit, solveCurveFit } from './curvefit';
import { pcaSig, solvePca } from './pca';
import { solveBoxes } from './boxes';
import { parseSlr, solveSlr } from './slr';
import { IC_DRIVERS, IC_MODES, IC_NOMINAL, IC_RATINGS, solveICocomo, type IcRating } from './icocomo';
import { solveFlexure } from './flexure';
import { solveHx } from './hx';
import { solveRel } from './reliability';
import { solveDivision } from './division';
import { solveSs } from './sserror';
import { showProb, solveMarkov } from './markov';
import { solveChi } from './chisq';
import { solveTransient, showAmps, sig as sig4t } from './transient';
import { solveAlphaBeta } from './alphabeta';
import { solveBloom } from './bloom';
import { solveClocks, type ClockEvent } from './clocks';
import { solveAStar } from './astar';
import { fourierCoefficient, WAVE_INFO } from './fourier';
import { solveSeg } from './segtree';
import { solveThevenin } from './thevenin';
import { sigmoid } from './logistic';
import { solveSemaphore } from './semaphore';
import { solveBrayton } from './brayton';
import { parseCutVertices, solveCutVertices } from './cutvertex';
import { LUMPED_SHAPES, solveLumped } from './lumped';
import { solveDeltaMod } from './deltamod';
import { solveBilinear } from './bilinear';
import { solveSvm } from './svm';
import { solveFin, showFin } from './fin';
import { solveCla } from './cla';
import { solveBva, type BvaMode } from './bva';
import { solveRefrig } from './refrig';
import { solveSeqDet } from './seqdet';
import { parseLossless, solveLossless } from './lossless';
import { parsePutnam, solvePutnam } from './putnam';
import { funcMapCounts, parseFuncMap, solveFuncMap } from './funcmap';
import { complexNumText, complexRootName, parseComplexNum, solveComplexNum } from './complexnum';
import { parseBackprop, solveBackprop } from './backprop';
import { parseWaitFor, solveWaitFor } from './waitfor';
import { parseVibration, solveVibration } from './vibration';
import { parseAdc, solveAdc } from './adc';
import { parsePfc, solvePfc } from './pfc';
import { solveNotch, type NotchKind } from './notch';
import { solveInfoFlow } from './infoflow';
import { ipText, solveLpm } from './lpm';
import { parseDeadPrev, solveDeadPrev, type DeadPrevScheme } from './deadprev';
import { showDistFit, solveDistFit } from './distfit';
import { parseHazards, solveHazards } from './hazards';
import { parseStateSpace, solveStateSpace } from './statespace';
import { PUMPING_LANGUAGES, showPumpString, solvePumping } from './pumping';
import { showFloat, solveFpAdd } from './fpadd';
import { solveAddrMode, type AddrModeId } from './addrmode';
import { solveGears } from './gears';
import { bodeAsymDb, bodePhase, showBode } from './bode';
import { SHIFT_NAMES, solveShift, type ShiftKind } from './shiftreg';
import { solveVenturi, type MeterKind } from './venturi';
import { solveHydrostatic, showHydro, type HydroShape } from './hydrostatic';
import { parseBuddy, solveBuddy } from './buddy';
import { solveSpearman } from './spearman';
import { solveExtrema } from './extrema';
import { solveInduction } from './induction';
import { solveSeqAnalysis } from './seqana';
import { laplaceAt, solveLaplace } from './laplace';
import { ordinal, solveArqSim } from './arqsim';
import { MGL_MODES, solveMgl } from './mgl';
import { showCode, showEdge, solvePrufer } from './prufer';
import { opPrecRelation, parseOpPrec, solveOpPrec } from './opprec';
import { solveMicro } from './microinstr';
import { parseDre, solveDre } from './dre';
import { parseSuperposition, solveSuperposition } from './superposition';
import { parseWorkingSet, solveWorkingSet, workingSetText } from './workingset';
import { parseVecField, solveVecField } from './vecfield';
import { buckinghamDimText, buckinghamFracValue, parseBuckingham, solveBuckingham } from './buckingham';
import { parseStp, solveStp } from './stp';
import { solveFourbar } from './fourbar';
import { CAM_LAW_NAMES, solveCam } from './cam';
import { solveZener } from './zener';
import { solveRadiation } from './radiation';
import { solveButterworth } from './butterworth';
import { solveFTest } from './ftest';
import { solveBurndown } from './burndown';
import { solveWritePolicy, writePolicyName } from './writepol';
import { showGsVector, solveGramSchmidt } from './gramschmidt';
import { solveTwoPc, type TpcFailure } from './twopc';
import { solveLinkState, type LsLink } from './linkstate';
import { parseToCnf, solveToCnf } from './tocnf';
import { nhSub, parseNhRec, solveNhRec } from './nhrec';
import { meshNum, solveMesh } from './mesh';
import { solvePipes } from './pipes';
import { solveLeadLag } from './leadlag';
import { solveMlfq } from './mlfq';
import { solveScrewJack } from './screwjack';
import { solveDac } from './dac';
import { solveRtt } from './rttest';
import { BP_NAMES, solveBranchPred } from './bpred';
import { SPC_CONSTANTS, solveControlChart } from './spc';
import { powerVec, solvePowerMethod } from './powermethod';
import { solveApriori, aprioriSetText as aprioriSet } from './apriori';
import { HC_LINKAGE_INFO, hcLabel, solveHclust } from './hclust';
import { STHAZARD_VARS, solveSthazard, sthazardSop } from './sthazard';
import { solveProp } from './proptest';
import { FIR_WINDOWS, showFir, solveFirwin } from './firwin';
import { solveLinhash } from './linhash';
import { solveInterleave } from './interleave';
import { COVERAGE_PROGRAMS, parseCoverage, solveCoverage } from './coverage';
import { solveIsomorphism } from './isomorph';
import { solveDbscan } from './dbscan';
import { MUTEX_ALGOS, solvePeterson } from './peterson';
import { solveQm } from './qm';
import { parseLiveness, solveLiveness } from './liveness';
import { MDP_ARROW, parseMdp, solveMdp } from './mdp';
import { solveBelt, type BeltKind } from './belt';
import { solveTwoPl, TWOPL_NAMES, type TwoPlMode } from './twopl';
import { parseTso, solveTso, type TsoMode } from './tso';
import { solveJoint } from './joint';
import { parsePoset, solvePoset } from './poset';
import { memChipHex, showWords, solveMemChip } from './memchip';
import { solveHalstead } from './halstead';
import { showRandVar, solveRandVar } from './randvar';
import { parseTac, solveTac } from './tac';
import { parseBasicBlocks, solveBasicBlocks } from './bblocks';
import { parseLexer, solveLexer } from './lexer';
import { parseTruss, solveTruss, trussNum } from './truss';
import { parseQuantifier, solveQuantifier, QUANT_ORDERS, QUANT_PREDICATES, type QuantOrder, type QuantPredicate } from './quantifier';
import { parseAmat, solveAmat } from './amat';
import { parseMusa, solveMusa } from './musa';
import { solveZtrans } from './ztrans';
import { solveTaylor, TAYLOR_FUNCTIONS } from './taylor';
import { BUCKLING_ENDS, solveBuckling } from './buckling';
import { solveAircomp } from './aircomp';
import { FF_INPUTS, solveFfconv, type FfKind } from './ffconv';
import { solveTransformer } from './transformer';
import { showLinRec, solveLinRec } from './linrec';
import { showLU, solveLU } from './ludecomp';
import { showPID, solvePID } from './pid';
import { nfaAccepts, parseRegex, solveRegex } from './regexlab';
import { showEvm, solveEvm } from './evm';
import { kruskal } from './mst';
import { analyseArq, analyseLink, fmtRate } from './netflow';
import { parseGraph } from './graphlab';
import { DISK_INFO, diskSchedule, PAGE_INFO, pageReplacement, schedule, SCHED_INFO, type DiskAlgorithm, type PageAlgorithm, type Proc, type SchedAlgorithm } from './oslab';
import { convolve, routh, showPoly } from './signals';
import { analyseProcess, carnot, diesel, GASES, otto, PROCESS_INFO, sig4, type ProcessInput } from './thermo';
import { choose, phi } from './statlab';
import { showRisk, solveRisk } from './riskexp';
import { MUTATION_PROGRAMS, solveMutation } from './mutation';
import { solveMesi, type MesiOp } from './mesi';
import { showSpanEdge, solveSpanTree, type SpanEdge } from './spantree';
import { solveExtSort } from './extsort';
import { parseMreg, solveMreg } from './mreg';
import { parseMealyMoore, solveMealyMoore } from './mealymoore';
import { parseQuadForm, showQf, solveQuadForm } from './quadform';
import { parseForkTree, solveForkTree } from './forktree';
import { showClutch, solveClutch } from './clutch';
import { showPageRank, solvePageRank } from './pagerank';
import { showFfTiming, solveFfTiming } from './fftiming';
import { parseNodal, showNodal, solveNodal } from './nodal';
import { showNyquist, solveNyquist } from './nyquist';
import { showCpump, solveCpump } from './cpump';
import { solveMerge3 } from './merge3';
import { showContRv, showContRvPoly, solveContRv } from './contrv';
import { showMvtPoly, solveMvt } from './mvt';
import { showSwitching, solveSwitching } from './switching';
import { solveFdEquiv } from './fdequiv';
import { solveHavel } from './havel';
import { parseAmbiguity, solveAmbiguity } from './ambiguity';
import { showBitPair, solveBitPair } from './bitpair';
import { solveRbTree } from './rbtree';
import { showBalancing, solveBalancing } from './balancing';
import { showMagCircuit, solveMagCircuit } from './magcircuit';
import { SEVENSEG_NAMES, sevenSegDigit, solveSevenSeg } from './sevenseg';
import { showSoftmax, solveSoftmax } from './softmax';
import { showXcorr, solveXcorr } from './xcorr';
import { ptBytes, solvePtLevels } from './ptlevels';
import { solveBPlus } from './bplustree';
import { solveCodeDist } from './codedist';
import { solveMetacentre } from './metacentre';
import { solveBetaGamma } from './betagamma';
import { binomBig, solveCatalan } from './catalan';
import { wallaceCapacity, wallaceLevels } from './wallace';
import { apfdAdditionalOrder, apfdOf, apfdOrderText } from './apfd';
import { REACHDEF_EXAMPLES, parseReachDef, reachDefSet, solveReachDef } from './reachdef';
import { AVAILEXPR_EXAMPLES, availExprSet, parseAvailExpr, solveAvailExpr } from './availexpr';
import { STTEST_EXAMPLES, parseStTest, solveStTest } from './sttest';
import { resStateBits, solveResTable } from './restable';
import { solveRabinKarp } from './rabinkarp';
import { solveBoyerMoore } from './boyermoore';
import { polePlaceRootText, solvePolePlace } from './poleplace';
import { solveTankDrain } from './tankdrain';
import { ldaSig, parseLda, solveLda } from './fisherlda';
import { lcomSig, solveLcom } from './lcom';
import { solveBully } from './bully';
import { solveRomberg } from './romberg';
import { solveGaussQuad } from './gaussquad';
import { solveByteStuff } from './bytestuff';
import { solveDecoderFn } from './decoderfn';
import { solvePigeonhole } from './pigeonhole';
import { parseBitmapIndex, solveBitmapIndex } from './bitmapidx';
import { parseSuperkeys, solveSuperkeys } from './superkey';
import { parseInterrupts, solveInterrupts } from './interrupts';
import { fmtBearing, solveBearing } from './bearing';
import { solveNQueens } from './nqueens';
import { fmtDoubleInt, parseDoubleInt, solveDoubleInt } from './doubleint';
import { parseFileAlloc, solveFileAlloc } from './filealloc';
import { parseSdt, solveSdt } from './sdt';
import { bcHex, solveBasicComputer } from './basiccomp';
import { flywheelSigned, fmtFlywheel, solveFlywheel } from './flywheel';
import { fmtFm, solveFmMod } from './fmmod';
import { showMaxSub, solveMaxSub } from './maxsub';
import { fmtSettling, solveSettling } from './settling';
import { fmtBarber, solveBarber } from './barber';
import { fmtFuzzy, solveFuzzy, type FuzzySet } from './fuzzy';
import { fmtMann, solveMann } from './mannwhitney';
import { fmtWilcoxon, solveWilcoxon } from './wilcoxon';
import { fmtTxLine, solveTxLine } from './txline';
import { solvePcp, type PcpTile } from './pcp';
import { solveMvd } from './mvd';
import { fmtKanban, solveKanban } from './kanban';
import { fmtTcpWin, solveTcpWin } from './tcpwin';
import { fmtDram, solveDram } from './dramrefresh';
import { parseNandNor, solveNandNor } from './nandnor';
import { fmtImpactLoad, solveImpactLoad } from './impactload';
import { fmtBurstPred, solveBurstPred } from './burstpred';
import { hopfieldEnergy, hopfieldWeights } from './hopfield';
import { fmtHistSel, solveHistSel } from './histsel';
import { fmtDb, solveLinkBudget } from './linkbudget';
import { solveBurnside } from './burnside';
import { fmtRuin, solveRuin } from './ruin';
import { fmtExergy, solveExergy } from './exergy';
import { fmtHull, solveHull } from './convexhull';
import { solveNetGraph } from './netgraph';
import { peepText, solvePeephole, type PeepLine } from './peephole';
import { DATAFLOW_PROGRAMS, solveDataflow } from './dataflow';
import { solveOmega } from './omega';
import { selectTimes, skipTimes } from './fastadder';
import { optBstCellText, solveOptBst } from './optbst';
import { solveAc3, type Ac3Op } from './arcconsistency';
import { solveHungarian } from './hungarian';
import { solveOpenChannel, ocFmt } from './openchannel';
import { dmSig, dmUnit, solveDigiMod } from './digimod';
import { solveStride, stSig } from './stride';
import { cfsSig, cfsWeight, solveCfs } from './cfs';
import { residuePolyText, resZText, solveResidue } from './residue';
import { showRivet, solveRivet } from './rivet';
import { showKruskal, solveKruskal } from './kruskal';
import { hillDet, solveHill } from './hill';
import { showAcBridge, solveAcBridge } from './acbridge';
import { correctNext, parsePredCorr, PREDCORR_INFO, predictNext, solvePredCorr, type PredCorrResult } from './predcorr';
import { fmtRecap, solveRecap } from './recapture';
import { solveJosephus } from './josephus';
import { parseFixedPoint, solveFixedPoint } from './fixedpoint';
import { solveBirthday } from './birthday';
import { solveChromPoly } from './chrompoly';
import { schSig, solveSchmitt } from './schmitt';
import { parsePla, solvePla } from './pla';
import { parseRenaming, solveRenaming } from './renaming';
import { parseSethi, solveSethi } from './sethiullman';
import { nullShow, parseNulls, solveNulls } from './nulls';
import { mosSig, solveMosfet } from './mosfet';
import { PHIL_STRATEGY_LABEL, philOrder, solvePhilosophers } from './philosophers';
import { adaSig, adaStumpText, bestStump, solveAdaboost } from './adaboost';
import { mdSig, solveMomentDist } from './momentdist';
import { amHz, amSig, amWatts, solveAmMod } from './ammod';
import { mcdcBits, parseMcdc, solveMcdc } from './mcdc';
import { shockSig, solveShock } from './shock';
import { mleSig, solveMle } from './mle';
import { parseSimpleGraph } from './graphprops';
import { fmtGovernor, solveGovernor } from './governor';
import { solveCyclicCode } from './cycliccode';
import { solveContab } from './contab';
import { solveSkipList } from './skiplist';
import { showThick, solveThickCyl } from './thickcyl';
import { juryPoly, showJury, solveJury } from './jury';
import { showBlayer, solveBlayer } from './blayer';
import { gaFitness, showGenetic, solveGenetic } from './genetic';
import { closure, showFd, type Fd } from './dblab';
import { solveNat, type NatEvent } from './nat';
import { showQsize, solveQsize } from './qsize';
import { parseArgument, solveArgument } from './argcheck';
import { parseDeflection, showMm, solveDeflection } from './deflect';
import { showHmm, solveHmm } from './viterbi';
import { solveStateMin, type StateMinRow } from './statemin';
import { solveNozzle } from './nozzle';
import { RW_POLICIES, solveRw, type RwStep } from './readwrite';
import { showCayley, showCayleyMatrix, showCharPoly, solveCayley } from './cayley';
import { parseMason, showMasonNum, solveMason } from './mason';
import { parseDecisionTable, showDecTableRule, solveDecisionTable } from './dtable';
import { solveHttpTime } from './httptime';
import { showMoreDistP, solveMoreDist } from './moredist';
import { solveDcMachine } from './dcmachine';
import { solveIncExc } from './incexc';
import { solveRegAlloc } from './regalloc';
import { fmtGroupBy, solveGroupBy } from './groupby';
import { parseMemLayout, solveMemLayout } from './memlayout';
import { solveCnn } from './cnnconv';
import { fmtDiskAcc, solveDiskAccess } from './diskaccess';
import { fmtLogicFam, solveLogicFam } from './logicfam';
import { fmtHydJump, solveHydJump } from './hydjump';
import { fmtHelSpring, solveHelSpring } from './helspring';
import { fmtCircConv, solveCircConv } from './circconv';
import { solveRelDiv } from './reldiv';
import { CLIPPER_INFO, fmtClipper, solveClipper, type ClipperKind } from './clipper';
import { elimReMatches, parseStateElim, solveStateElim } from './stateelim';
import { ADDR_INFO, parseAddrCode, solveAddrCode, type AddrKind } from './addrcode';
import { solvePairwise } from './pairwise';
import { ipv6Compress, ipv6Full, ipv6ZeroRun } from './ipv6';
import { showMatching, solveStable } from './stable';
import { parseOde2, solveOde2 } from './ode2';
import { solveMoments } from './moments';
import { solveFriction } from './friction';
import { solveMutual, MUTUAL_CONNS, type MutualConn } from './mutual';
import { solveEngine } from './engine';
import { solveRoc } from './roc';
import { solveSegmentation } from './segmem';
import { solvePriorityEncoder } from './prienc';
import { sigAt, solveSigOps } from './sigops';
import { solveMagComp } from './magcomp';
import { genPow, solveGenFunc, type GenFactor } from './genfunc';
import { showCountInf, solveCountInf } from './countinf';
import { parsePathVector, showPath, solvePathVector } from './pathvector';
import { parseBlockOpt, showBlockInstr, solveBlockOpt } from './blockopt';
import { BARREL_MODES, parseBarrel, solveBarrel } from './barrel';
import { solveWattmeter, wattmeterPower } from './wattmeter';
import { occTest, solveOcc, type OccTxn } from './occ';
import { fmtHeatEq } from './heateq';
import { showFreq555, showTime555, solveTimer555 } from './timer555';
import { PRIINV_PROTOCOLS, solvePriInv, type PriInvProtocol } from './priinv';
import { parseProduct, PRODUCT_OPS, showProductWord, solveProduct, type ProductOp } from './dfaproduct';
import { parseScoreboard, solveScoreboard } from './scoreboard';
import { parseArden, showArdenEq, solveArden } from './arden';
import { showJmgo, solveJmgo } from './jmgo';
import { parseJoinOrder, showJo, solveJoinOrder } from './joinorder';
import { showHallSet, solveHall } from './hall';
import { solveFfWave, type FfWaveKind } from './ffwave';
import { solveSplay, splayLevels, type SplayOp } from './splay';
import { failPrincipal, showFail, solveFailTheory } from './failtheory';
import { syncGenEmf } from './syncgen';
import { solvePlayfair } from './playfair';
import { convPipeNu } from './convpipe';
import { solveKalman } from './kalman';
import { solveDabble } from './dabble';
import { solveSemijoin } from './semijoin';
import { parseActRec, solveActRec } from './actrec';
import { solveBusArb } from './busarb';
import { solveMaintIndex } from './maintindex';
import { bootRanks } from './bootstrap';
import { parseRicart, solveRicart } from './ricart';
import { fmtWeld, solveWeld } from './weld';
import { solveLzw } from './lzw';
import { looMeanOverfit, showOverfit } from './overfit';
import { showKs, solveKs } from './kstest';
import { solveWaterHammer } from './waterhammer';
import { showMaxMin, solveMaxMin } from './maxmin';
import { parseCeAmp, solveCeAmp } from './ceamp';
import { parseCk, solveCk } from './ckmetrics';
import { secdedCheckBits, solveSecded } from './secded';
import { powMod, solvePrimality } from './primality';
import { solveBcdAdder } from './bcdadder';
import { parseLalr, solveLalr } from './lalr';
import { solveAries } from './aries';
import { solveChaining } from './chaining';
import { solveRosette } from './rosette';
import { solveInsulation } from './insulation';
import { ISOLATION_LEVELS, parseIsolation, solveIsolation } from './isolation';
import { showNpvMoney, solveNpv } from './npv';
import { solveEpicyclic } from './epicyclic';
import { solveAttention } from './attention';
import { solveArithCode } from './arithcode';
import { solveEcc } from './ecc';
import { solveImpInv } from './impinv';
import { showRevolvePoly, solveRevolve } from './revolve';
import { DCDC_NAMES, showDcdc, solveDcdc } from './dcdc';
import { parseTomasulo, solveTomasulo } from './tomasulo';
import { parseBdd, solveBdd, walkBdd } from './bdd';
import { filePermOctal, filePermText, parseFilePerm, solveFilePerm } from './fileperm';
import { permCycleText, solvePermCycle } from './permcycle';
import { showAnova2, solveAnova2 } from './anova2';
import { compandExpand, showCompand, solveCompand } from './compand';
import { bpInstrText, parseBackpatch, solveBackpatch } from './backpatch';
import { showSpline, solveSpline, splinePieceText } from './spline';
import { solveMaxFlow } from './maxflow';
import { cdmaBitText, cdmaChipsText, showCdma, solveCdma, walshCodes, type CdmaBit } from './cdma';
import { accSampPoint, showAccSamp } from './accsamp';
import { parseCombust, showCombust, solveCombust } from './combust';
import { showSymNumber, showSymPhasor, solveSymComp, symSize } from './symcomp';
import { raceOpText, raceOutcomes, raceSerial, showRace, solveRace, type RaceOp } from './racecond';
import { showSvd, solveSvd } from './svd';
import { solveWinFn } from './winfn';
import { showPkg, solvePkgMetrics } from './pkgmetrics';
import { solveRv } from './rvencode';
import { cmosLiterals, parseCmos, solveCmos } from './cmosgate';
import { solveNim } from './nim';
import { showSuperhet, showSuperhetFreq, solveSuperhet } from './superhet';
import { parseGreibach, solveGreibach } from './greibach';
import { showInfluence, solveInfluence } from './influence';
import { showOptimiser, solveOptimisers } from './optimisers';
import { CELLULAR_SECTORS, showCellular, solveCellular, type CellularSectors } from './cellular';
import { showWeibull, weibullReliability } from './weibull';
import { solveJobSeq } from './jobseq';
import { showDispatch, showDispatchFine, solveDispatch } from './dispatch';
import { parseFollowpos, showPositions, solveFollowpos } from './followpos';
import { solveDatacube } from './datacube';
import { showFromLog, showMetastab, solveMetastab } from './metastab';
import { parseVector, solveVector } from './vectorproc';
import { friisFactor, showNoise } from './noisefig';
import { AHP_RANDOM_INDEX, showAhp, solveAhp } from './ahp';
import { VDW_GASES, showVdw, solveVdw, type VdwGas } from './vanderwaals';
import { countDebruijnRings, solveDebruijn } from './debruijn';
import { showSsd, solveSsd } from './ssdgc';
import { showString, stringCoefficient } from './wavestring';

export type PracticeTopic = 'cpu' | 'page' | 'disk' | 'subnet' | 'crc' | 'booth' | 'cache_bits' | 'cache_misses' | 'twos' | 'base' | 'postfix' | 'binomial' | 'beam' | 'rlc' | 'mohr' | 'fit' | 'translate' | 'eat' | 'routh' | 'conv' | 'hash' | 'heap' | 'avl' | 'lcs' | 'knapsack' | 'edit' | 'mcm' | 'mst' | 'saw' | 'gaswork' | 'cycle' | 'reynolds' | 'bernoulli' | 'huffman' | 'floyd' | 'capacity' | 'rsa' | 'kmp' | 'pipeline' | 'btree' | 'tcp' | 'topo' | 'counter' | 'bellman' | 'dft' | 'mux' | 'eigen' | 'inode' | 'kmeans' | 'entropy' | 'bayes' | 'knn' | 'confusion' | 'gradient' | 'logic' | 'closure' | 'sets' | 'arrange' | 'gcd' | 'totient' | 'joins' | 'ipfrag' | 'cyk' | 'handshake' | 'lp' | 'interp' | 'turing' | 'queue' | 'exthash' | 'dsu' | 'opamp' | 'torsion' | 'heat' | 'fenwick' | 'second' | 'cpm' | 'cocomo' | 'cyclomatic' | 'raid' | 'trie' | 'threephase' | 'transport' | 'projectile' | 'cpuperf' | 'dbindex' | 'aloha' | 'csmacd' | 'flags' | 'linecode' | 'bitstuff' | 'bjt' | 'fp' | 'axial' | 'rectifier' | 'checksum' | 'ztest' | 'flexure' | 'lmtd' | 'availability' | 'division' | 'sserror' | 'markov' | 'chisq' | 'regex' | 'evm' | 'transient' | 'alphabeta' | 'bloom' | 'clocks' | 'astar' | 'fourier' | 'segtree' | 'thevenin' | 'consistent' | 'logistic' | 'semaphore' | 'brayton' | 'bva' | 'refrig' | 'seqdet' | 'addrmode' | 'gears' | 'bode' | 'shiftreg' | 'venturi' | 'belt' | 'twopl' | 'memchip' | 'halstead' | 'randvar' | 'tac' | 'linrec' | 'lu' | 'pid' | 'fin' | 'cla' | 'tso' | 'joint' | 'poset' | 'bblocks' | 'amat' | 'musa' | 'ztrans' | 'taylor' | 'buckling' | 'transformer' | 'aircomp' | 'ffconv' | 'ttest' | 'joincost' | 'pda' | 'zgroup' | 'opcodes' | 'icocomo' | 'thincyl' | 'recovery' | 'ucp' | 'aliasing' | 'stardelta' | 'ripple' | 'anova' | 'iterative' | 'jet' | 'iotransfer' | 'rtsched' | 'pca' | 'boxes' | 'slr' | 'shaper' | 'inertia' | 'twoport' | 'clt' | 'psychro' | 'rlocus' | 'bincodes' | 'curvefit' | 'pumping' | 'fpadd' | 'lossless' | 'putnam' | 'funcmap' | 'complexnum' | 'backprop' | 'waitfor' | 'vibration' | 'statespace' | 'adc' | 'pfc' | 'notch' | 'infoflow' | 'lpm' | 'deadprev' | 'distfit' | 'hazards' | 'lexer' | 'quant' | 'truss' | 'hydro' | 'buddy' | 'spearman' | 'mdp' | 'extrema' | 'induction' | 'seqana' | 'laplace' | 'arqsim' | 'mgl' | 'prufer' | 'opprec' | 'micro' | 'dre' | 'superposition' | 'workingset' | 'vecfield' | 'buckingham' | 'stp' | 'fourbar' | 'hclust' | 'sthazard' | 'proptest' | 'firwin' | 'linhash' | 'interleave' | 'liveness' | 'coverage' | 'isomorph' | 'dbscan' | 'peterson' | 'qm' | 'cam' | 'zener' | 'radiation' | 'butter' | 'ftest' | 'burndown' | 'writepol' | 'gram' | 'twopc' | 'linkstate' | 'tocnf' | 'nhrec' | 'mesh' | 'pipes' | 'leadlag' | 'mlfq' | 'screwjack' | 'dac' | 'apriori' | 'rtt' | 'bpred' | 'spc' | 'power' | 'risk' | 'qsize' | 'dfaprod' | 'argcheck' | 'deflect' | 'hmm' | 'statemin' | 'nozzle' | 'rw' | 'cayley' | 'mason' | 'dtable' | 'http' | 'moredist' | 'dcmachine' | 'incexc' | 'regalloc' | 'groupby' | 'memlayout' | 'cnn' | 'diskacc' | 'logicfam' | 'hydjump' | 'helspring' | 'circconv' | 'reldiv' | 'clipper' | 'stateelim' | 'addrcode' | 'pairwise' | 'ipv6' | 'stable' | 'ode2' | 'moments' | 'friction' | 'mutual' | 'engine' | 'roc' | 'segmem' | 'prienc' | 'sigops' | 'mutation' | 'nat' | 'mesi' | 'spantree' | 'extsort' | 'mreg' | 'mealymoore' | 'quadform' | 'forktree' | 'clutch' | 'pagerank' | 'fftiming' | 'nodal' | 'nyquist' | 'cpump' | 'merge3' | 'contrv' | 'mvt' | 'switching' | 'fdequiv' | 'havel' | 'ambiguity' | 'bitpair' | 'rbtree' | 'balancing' | 'magcircuit' | 'sevenseg' | 'softmax' | 'xcorr' | 'ptlevels' | 'bplus' | 'codedist' | 'metacentre' | 'betagamma' | 'catalan' | 'wallace' | 'apfd' | 'reachdef' | 'contab' | 'skiplist' | 'thickcyl' | 'jury' | 'blayer' | 'genetic' | 'priinv' | 'timer555' | 'chebyshev' | 'magcomp' | 'genfunc' | 'countinf' | 'occ' | 'heateq' | 'availexpr' | 'sttest' | 'restable' | 'rabinkarp' | 'governor' | 'cyclic' | 'boyermoore' | 'poleplace' | 'tankdrain' | 'fisherlda' | 'lcom' | 'bully' | 'romberg' | 'birthday' | 'chrompoly' | 'schmitt' | 'pla' | 'renaming' | 'sethi' | 'nulls' | 'mosfet' | 'philosophers' | 'adaboost' | 'momentdist' | 'ammod' | 'mcdc' | 'shock' | 'mle' | 'gaussquad' | 'bytestuff' | 'decoderfn' | 'pigeonhole' | 'bitmapidx' | 'sdt' | 'basiccomp' | 'flywheel' | 'fmmod' | 'maxsub' | 'settling' | 'barber' | 'fuzzy' | 'mannwhitney' | 'recapture' | 'josephus' | 'fixedpt' | 'pathvec' | 'blockopt' | 'barrel' | 'wattmeter' | 'superkey' | 'interrupts' | 'bearing' | 'nqueens' | 'doubleint' | 'filealloc' | 'cutvertex' | 'lumped' | 'deltamod' | 'bilinear' | 'svm' | 'wilcoxon' | 'txline' | 'pcp' | 'mvd' | 'kanban' | 'tcpwin' | 'dram' | 'nandnor' | 'impactload' | 'predcorr' | 'burstpred' | 'hopfield' | 'histsel' | 'linkbudget' | 'burnside' | 'ruin' | 'exergy' | 'hull' | 'netgraph' | 'peephole' | 'dataflow' | 'omega' | 'fastadd' | 'optbst' | 'ac3' | 'hungarian' | 'openchannel' | 'digimod' | 'stride' | 'rivet' | 'kruskal' | 'hill' | 'acbridge' | 'scoreboard' | 'arden' | 'jmgo' | 'joinorder' | 'hall' | 'ffwave' | 'splay' | 'failtheory' | 'cfs' | 'residue' | 'qlearn' | 'syncgen' | 'playfair' | 'convpipe' | 'kalman' | 'dabble' | 'bootstrap' | 'semijoin' | 'busarb' | 'maintindex' | 'planar' | 'actrec' | 'ricart' | 'weld' | 'lzw' | 'overfit' | 'kstest' | 'waterhammer' | 'maxmin' | 'ceamp' | 'ckmetrics' | 'impinv' | 'revolve' | 'secded' | 'primality' | 'bcdadder' | 'lalr' | 'aries' | 'chaining' | 'rosette' | 'insulation' | 'ecc' | 'arithcode' | 'attention' | 'epicyclic' | 'npv' | 'isolation' | 'dcdc' | 'tomasulo' | 'bdd' | 'fileperm' | 'permcycle' | 'anova2' | 'compand' | 'backpatch' | 'spline' | 'maxflow' | 'cdma' | 'accsamp' | 'combust' | 'symcomp' | 'racecond' | 'svd' | 'winfn' | 'pkgmetrics' | 'rvencode' | 'cmosgate' | 'nim' | 'superhet' | 'greibach' | 'influence' | 'optimisers' | 'cellular' | 'weibull' | 'jobseq' | 'dispatch' | 'followpos' | 'datacube' | 'metastab' | 'vectorproc' | 'noisefig' | 'ahp' | 'vanderwaals' | 'debruijn' | 'ssdgc' | 'wavestring';

export const PRACTICE_TOPICS: { id: PracticeTopic; name: string; subject: string; href: string; difficulty: 1 | 2 | 3 }[] = [
  { id: 'cpu', name: 'CPU scheduling', subject: 'Operating Systems', href: '/lab/scheduling', difficulty: 3 },
  { id: 'page', name: 'Page replacement', subject: 'Operating Systems', href: '/lab/paging', difficulty: 2 },
  { id: 'disk', name: 'Disk scheduling', subject: 'Operating Systems', href: '/lab/disk', difficulty: 2 },
  { id: 'inode', name: 'Largest file of an inode', subject: 'Operating Systems', href: '/lab/inode', difficulty: 2 },
  { id: 'fit', name: 'Memory allocation', subject: 'Operating Systems', href: '/lab/memory', difficulty: 2 },
  { id: 'translate', name: 'Paging address translation', subject: 'Operating Systems', href: '/lab/memory', difficulty: 2 },
  { id: 'eat', name: 'TLB effective access time', subject: 'Operating Systems', href: '/lab/memory', difficulty: 1 },
  { id: 'subnet', name: 'IP subnetting', subject: 'Computer Networks', href: '/lab/subnet', difficulty: 2 },
  { id: 'saw', name: 'Stop-and-wait and sliding window', subject: 'Computer Networks', href: '/lab/netflow', difficulty: 2 },
  { id: 'capacity', name: 'Channel capacity and bit rate', subject: 'Computer Networks', href: '/lab/capacity', difficulty: 2 },
  { id: 'rsa', name: 'RSA and Diffie-Hellman', subject: 'Computer Networks', href: '/lab/crypto', difficulty: 2 },
  { id: 'crc', name: 'CRC', subject: 'Computer Networks', href: '/lab/errors', difficulty: 2 },
  { id: 'booth', name: "Booth's multiplication", subject: 'Computer Organisation', href: '/lab/booth', difficulty: 3 },
  { id: 'cache_bits', name: 'Cache address bits', subject: 'Computer Organisation', href: '/lab/cache', difficulty: 2 },
  { id: 'cache_misses', name: 'Cache hits and misses', subject: 'Computer Organisation', href: '/lab/cache', difficulty: 2 },
  { id: 'tcp', name: 'TCP congestion window', subject: 'Computer Networks', href: '/lab/tcp', difficulty: 2 },
  { id: 'mux', name: 'Multiplexer data inputs', subject: 'Digital Logic', href: '/lab/mux', difficulty: 2 },
  { id: 'counter', name: 'Counter flip-flop inputs', subject: 'Digital Logic', href: '/lab/counter', difficulty: 2 },
  { id: 'pipeline', name: 'Pipeline speedup', subject: 'Computer Organisation', href: '/lab/pipeline', difficulty: 2 },
  { id: 'btree', name: 'B-tree insertion', subject: 'Databases', href: '/lab/btree', difficulty: 2 },
  { id: 'twos', name: "Two's complement", subject: 'Digital Logic', href: '/lab/numbers', difficulty: 1 },
  { id: 'base', name: 'Number base conversion', subject: 'Digital Logic', href: '/lab/numbers', difficulty: 1 },
  { id: 'postfix', name: 'Infix to postfix', subject: 'Data Structures', href: '/lab/expression', difficulty: 2 },
  { id: 'hash', name: 'Hashing with open addressing', subject: 'Data Structures', href: '/lab/hashing', difficulty: 2 },
  { id: 'heap', name: 'Building a heap', subject: 'Data Structures', href: '/lab/heap', difficulty: 2 },
  { id: 'avl', name: 'AVL tree insertion', subject: 'Data Structures', href: '/lab/avl', difficulty: 3 },
  { id: 'lcs', name: 'Longest common subsequence', subject: 'Algorithms', href: '/lab/dp', difficulty: 2 },
  { id: 'knapsack', name: '0-1 knapsack', subject: 'Algorithms', href: '/lab/dp', difficulty: 3 },
  { id: 'edit', name: 'Edit distance', subject: 'Algorithms', href: '/lab/dp', difficulty: 2 },
  { id: 'mcm', name: 'Matrix-chain multiplication', subject: 'Algorithms', href: '/lab/dp', difficulty: 3 },
  { id: 'mst', name: 'Minimum spanning tree', subject: 'Algorithms', href: '/lab/mst', difficulty: 2 },
  { id: 'huffman', name: 'Huffman coding', subject: 'Algorithms', href: '/lab/huffman', difficulty: 2 },
  { id: 'kmp', name: 'KMP prefix table', subject: 'Algorithms', href: '/lab/strmatch', difficulty: 2 },
  { id: 'bellman', name: 'Bellman–Ford distances', subject: 'Algorithms', href: '/lab/bellman', difficulty: 2 },
  { id: 'topo', name: 'Topological order', subject: 'Algorithms', href: '/lab/toposort', difficulty: 2 },
  { id: 'floyd', name: 'All-pairs shortest paths', subject: 'Algorithms', href: '/lab/floyd', difficulty: 3 },
  { id: 'eigen', name: 'Eigenvalues of a matrix', subject: 'Linear Algebra', href: '/lab/eigen', difficulty: 2 },
  { id: 'kmeans', name: 'k-means centroids', subject: 'Machine Learning', href: '/lab/kmeans', difficulty: 2 },
  { id: 'entropy', name: 'Entropy and information gain', subject: 'Machine Learning', href: '/lab/dtree', difficulty: 2 },
  { id: 'bayes', name: 'Naive Bayes probability', subject: 'Machine Learning', href: '/lab/bayes', difficulty: 2 },
  { id: 'knn', name: 'k-nearest neighbours', subject: 'Machine Learning', href: '/lab/knn', difficulty: 1 },
  { id: 'confusion', name: 'Precision, recall and F1', subject: 'Machine Learning', href: '/lab/metrics', difficulty: 1 },
  { id: 'gradient', name: 'One step of gradient descent', subject: 'Machine Learning', href: '/lab/gradient', difficulty: 2 },
  { id: 'logic', name: 'Truth table of a formula', subject: 'Discrete Mathematics', href: '/lab/proplogic', difficulty: 1 },
  { id: 'closure', name: 'Transitive closure', subject: 'Discrete Mathematics', href: '/lab/relations', difficulty: 2 },
  { id: 'sets', name: 'Inclusion-exclusion', subject: 'Discrete Mathematics', href: '/lab/sets', difficulty: 1 },
  { id: 'arrange', name: 'Permutations and combinations', subject: 'Discrete Mathematics', href: '/lab/counting', difficulty: 2 },
  { id: 'gcd', name: 'GCD and LCM by Euclid', subject: 'Discrete Mathematics', href: '/lab/numtheory', difficulty: 1 },
  { id: 'totient', name: 'Euler totient', subject: 'Discrete Mathematics', href: '/lab/numtheory', difficulty: 2 },
  { id: 'joins', name: 'Size of a join', subject: 'Databases', href: '/lab/joins', difficulty: 2 },
  { id: 'ipfrag', name: 'IP fragmentation', subject: 'Computer Networks', href: '/lab/ipfrag', difficulty: 2 },
  { id: 'cyk', name: 'CYK table cell', subject: 'Theory of Computation', href: '/lab/cyk', difficulty: 3 },
  { id: 'handshake', name: 'Handshake lemma', subject: 'Discrete Mathematics', href: '/lab/graphtheory', difficulty: 1 },
  { id: 'lp', name: 'Linear programming optimum', subject: 'Engineering Mathematics', href: '/lab/lp', difficulty: 2 },
  { id: 'interp', name: 'Interpolation', subject: 'Engineering Mathematics', href: '/lab/interpolation', difficulty: 2 },
  { id: 'turing', name: 'Tracing a Turing machine', subject: 'Theory of Computation', href: '/lab/turing', difficulty: 2 },
  { id: 'queue', name: 'Single-server queue', subject: 'Probability and Statistics', href: '/lab/queueing', difficulty: 2 },
  { id: 'exthash', name: 'Extendible hashing', subject: 'Databases', href: '/lab/exthash', difficulty: 2 },
  { id: 'dsu', name: 'Disjoint sets', subject: 'Data Structures', href: '/lab/unionfind', difficulty: 1 },
  { id: 'opamp', name: 'Op-amp amplifiers', subject: 'Basic Electrical Engineering', href: '/lab/opamp', difficulty: 1 },
  { id: 'torsion', name: 'Torsion of a shaft', subject: 'Mechanics of Solids', href: '/lab/torsion', difficulty: 2 },
  { id: 'heat', name: 'Heat conduction through a wall', subject: 'Thermodynamics', href: '/lab/heat', difficulty: 2 },
  { id: 'fenwick', name: 'Fenwick tree cells', subject: 'Data Structures', href: '/lab/fenwick', difficulty: 2 },
  { id: 'second', name: 'Second-order step response', subject: 'Control Systems', href: '/lab/secondorder', difficulty: 2 },
  { id: 'cpm', name: 'Critical path and float', subject: 'Software Engineering', href: '/lab/cpm', difficulty: 2 },
  { id: 'cocomo', name: 'Basic COCOMO estimate', subject: 'Software Engineering', href: '/lab/swmetrics', difficulty: 1 },
  { id: 'cyclomatic', name: 'Cyclomatic complexity', subject: 'Software Engineering', href: '/lab/swmetrics', difficulty: 1 },
  { id: 'raid', name: 'RAID capacity', subject: 'Operating Systems', href: '/lab/raid', difficulty: 1 },
  { id: 'trie', name: 'Trie node count', subject: 'Data Structures', href: '/lab/trie', difficulty: 2 },
  { id: 'threephase', name: 'Three-phase loads', subject: 'Basic Electrical Engineering', href: '/lab/threephase', difficulty: 2 },
  { id: 'transport', name: 'Transportation: starting cost', subject: 'Engineering Mathematics', href: '/lab/transport', difficulty: 2 },
  { id: 'projectile', name: 'Projectile motion', subject: 'Engineering Mechanics', href: '/lab/projectile', difficulty: 1 },
  { id: 'cpuperf', name: 'CPI and CPU time', subject: 'Computer Organisation', href: '/lab/cpuperf', difficulty: 1 },
  { id: 'dbindex', name: 'File blocks and index levels', subject: 'Databases', href: '/lab/dbindex', difficulty: 2 },
  { id: 'aloha', name: 'ALOHA throughput', subject: 'Computer Networks', href: '/lab/mac', difficulty: 1 },
  { id: 'csmacd', name: 'Ethernet minimum frame', subject: 'Computer Networks', href: '/lab/mac', difficulty: 1 },
  { id: 'flags', name: 'Carry and overflow flags', subject: 'Digital Logic', href: '/lab/flags', difficulty: 2 },
  { id: 'linecode', name: 'Line coding', subject: 'Computer Networks', href: '/lab/linecode', difficulty: 2 },
  { id: 'bitstuff', name: 'Bit stuffing', subject: 'Computer Networks', href: '/lab/linecode', difficulty: 1 },
  { id: 'bjt', name: 'Transistor Q-point', subject: 'Basic Electrical Engineering', href: '/lab/bjt', difficulty: 2 },
  { id: 'fp', name: 'Function points', subject: 'Software Engineering', href: '/lab/fpoints', difficulty: 1 },
  { id: 'axial', name: 'Axial stress and elongation', subject: 'Mechanics of Solids', href: '/lab/axial', difficulty: 1 },
  { id: 'rectifier', name: 'Rectifier output', subject: 'Basic Electrical Engineering', href: '/lab/rectifier', difficulty: 1 },
  { id: 'checksum', name: 'Internet checksum', subject: 'Computer Networks', href: '/lab/checksum', difficulty: 2 },
  { id: 'ztest', name: 'z-test statistic', subject: 'Probability and Statistics', href: '/lab/ztest', difficulty: 1 },
  { id: 'clt', name: 'Central limit theorem', subject: 'Probability and Statistics', href: '/lab/clt', difficulty: 2 },
  { id: 'flexure', name: 'Bending stress', subject: 'Mechanics of Solids', href: '/lab/flexure', difficulty: 2 },
  { id: 'inertia', name: 'Composite section inertia', subject: 'Mechanics of Solids', href: '/lab/inertia', difficulty: 2 },
  { id: 'lmtd', name: 'LMTD of a heat exchanger', subject: 'Thermodynamics', href: '/lab/hx', difficulty: 2 },
  { id: 'psychro', name: 'Psychrometry of moist air', subject: 'Thermodynamics', href: '/lab/psychro', difficulty: 2 },
  { id: 'availability', name: 'Availability from MTBF and MTTR', subject: 'Software Engineering', href: '/lab/reliability', difficulty: 1 },
  { id: 'division', name: 'Restoring and non-restoring division', subject: 'Computer Organisation', href: '/lab/division', difficulty: 3 },
  { id: 'sserror', name: 'Steady-state error', subject: 'Control Systems', href: '/lab/sserror', difficulty: 2 },
  { id: 'rlocus', name: 'Root locus', subject: 'Control Systems', href: '/lab/rlocus', difficulty: 3 },
  { id: 'bincodes', name: 'Gray, BCD and excess-3 codes', subject: 'Digital Electronics', href: '/lab/bincodes', difficulty: 1 },
  { id: 'curvefit', name: 'Least-squares curve fitting', subject: 'Engineering Mathematics', href: '/lab/curvefit', difficulty: 2 },
  { id: 'markov', name: 'Markov chains', subject: 'Probability and Statistics', href: '/lab/markov', difficulty: 2 },
  { id: 'chisq', name: 'Chi-square statistic', subject: 'Probability and Statistics', href: '/lab/chisq', difficulty: 2 },
  { id: 'transient', name: 'RC and RL transients', subject: 'Circuit Theory', href: '/lab/transient', difficulty: 2 },
  { id: 'alphabeta', name: 'Minimax and alpha-beta pruning', subject: 'Artificial Intelligence', href: '/lab/alphabeta', difficulty: 2 },
  { id: 'bloom', name: 'Bloom filter false positives', subject: 'Data Structures', href: '/lab/bloom', difficulty: 2 },
  { id: 'clocks', name: 'Lamport timestamps', subject: 'Distributed Systems', href: '/lab/clocks', difficulty: 2 },
  { id: 'astar', name: 'A* search on a grid', subject: 'Artificial Intelligence', href: '/lab/astar', difficulty: 2 },
  { id: 'fourier', name: 'Fourier series coefficients', subject: 'Signals and Systems', href: '/lab/fourier', difficulty: 2 },
  { id: 'segtree', name: 'Segment tree range queries', subject: 'Data Structures', href: '/lab/segtree', difficulty: 2 },
  { id: 'thevenin', name: 'Thévenin equivalent', subject: 'Circuit Theory', href: '/lab/thevenin', difficulty: 2 },
  { id: 'twoport', name: 'Two-port parameters', subject: 'Circuit Theory', href: '/lab/twoport', difficulty: 2 },
  { id: 'consistent', name: 'Consistent hashing', subject: 'Distributed Systems', href: '/lab/consistent', difficulty: 2 },
  { id: 'logistic', name: 'Logistic regression predictions', subject: 'Machine Learning', href: '/lab/logistic', difficulty: 2 },
  { id: 'semaphore', name: 'Producer–consumer semaphores', subject: 'Operating Systems', href: '/lab/semaphore', difficulty: 2 },
  { id: 'brayton', name: 'Brayton cycle efficiency', subject: 'Thermodynamics', href: '/lab/brayton', difficulty: 2 },
  { id: 'bva', name: 'Boundary value analysis', subject: 'Software Engineering', href: '/lab/bva', difficulty: 1 },
  { id: 'refrig', name: 'Refrigerator and heat pump COP', subject: 'Thermodynamics', href: '/lab/refrig', difficulty: 2 },
  { id: 'seqdet', name: 'Sequence detector', subject: 'Theory of Computation', href: '/lab/seqdet', difficulty: 2 },
  { id: 'addrmode', name: 'Addressing modes', subject: 'Computer Organisation', href: '/lab/addrmode', difficulty: 1 },
  { id: 'gears', name: 'Gear train speeds', subject: 'Engineering Mechanics', href: '/lab/gears', difficulty: 1 },
  { id: 'bode', name: 'Bode plot asymptotes and phase', subject: 'Control Systems', href: '/lab/bode', difficulty: 2 },
  { id: 'shiftreg', name: 'Shift-register counters', subject: 'Digital Electronics', href: '/lab/shiftreg', difficulty: 1 },
  { id: 'venturi', name: 'Venturi and orifice meters', subject: 'Fluid Mechanics', href: '/lab/venturi', difficulty: 2 },
  { id: 'belt', name: 'Belt drives', subject: 'Engineering Mechanics', href: '/lab/belt', difficulty: 2 },
  { id: 'twopl', name: 'Two-phase locking', subject: 'Database Management Systems', href: '/lab/twopl', difficulty: 2 },
  { id: 'memchip', name: 'Memory chips and decoders', subject: 'Computer Organisation', href: '/lab/memchip', difficulty: 1 },
  { id: 'halstead', name: 'Halstead metrics', subject: 'Software Engineering', href: '/lab/halstead', difficulty: 1 },
  { id: 'randvar', name: 'Discrete random variables', subject: 'Probability and Statistics', href: '/lab/randvar', difficulty: 1 },
  { id: 'tac', name: 'Three-address code', subject: 'Theory of Computation', href: '/lab/tac', difficulty: 2 },
  { id: 'linrec', name: 'Homogeneous linear recurrences', subject: 'Discrete Mathematics', href: '/lab/linrec', difficulty: 2 },
  { id: 'lu', name: 'LU decomposition', subject: 'Linear Algebra', href: '/lab/lu', difficulty: 2 },
  { id: 'pid', name: 'PID controller', subject: 'Control Systems', href: '/lab/pid', difficulty: 2 },
  { id: 'fin', name: 'Heat transfer from fins', subject: 'Thermodynamics', href: '/lab/fin', difficulty: 2 },
  { id: 'cla', name: 'Carry-lookahead adder', subject: 'Digital Logic', href: '/lab/cla', difficulty: 2 },
  { id: 'tso', name: 'Timestamp ordering', subject: 'Database Management Systems', href: '/lab/tso', difficulty: 2 },
  { id: 'joint', name: 'Joint distributions', subject: 'Probability and Statistics', href: '/lab/joint', difficulty: 2 },
  { id: 'poset', name: 'Posets and Hasse diagrams', subject: 'Discrete Mathematics', href: '/lab/poset', difficulty: 2 },
  { id: 'bblocks', name: 'Basic blocks and flow graphs', subject: 'Theory of Computation', href: '/lab/bblocks', difficulty: 2 },
  { id: 'amat', name: 'Memory hierarchy access time', subject: 'Computer Organisation', href: '/lab/amat', difficulty: 2 },
  { id: 'musa', name: 'Software reliability growth', subject: 'Software Engineering', href: '/lab/musa', difficulty: 2 },
  { id: 'ztrans', name: 'Z-transform and impulse response', subject: 'Signals and Systems', href: '/lab/ztrans', difficulty: 2 },
  { id: 'taylor', name: 'Taylor polynomials', subject: 'Engineering Mathematics', href: '/lab/taylor', difficulty: 2 },
  { id: 'buckling', name: 'Buckling of columns', subject: 'Mechanics of Solids', href: '/lab/buckling', difficulty: 2 },
  { id: 'transformer', name: 'Transformer efficiency', subject: 'Basic Electrical Engineering', href: '/lab/transformer', difficulty: 2 },
  { id: 'aircomp', name: 'Reciprocating air compressor', subject: 'Thermodynamics', href: '/lab/aircomp', difficulty: 2 },
  { id: 'ffconv', name: 'Flip-flop conversion', subject: 'Digital Electronics', href: '/lab/ffconv', difficulty: 2 },
  { id: 'ttest', name: "Student's t-test", subject: 'Probability and Statistics', href: '/lab/ttest', difficulty: 2 },
  { id: 'joincost', name: 'Join algorithm cost', subject: 'Database Management Systems', href: '/lab/joincost', difficulty: 2 },
  { id: 'pda', name: 'Pushdown automata', subject: 'Theory of Computation', href: '/lab/pda', difficulty: 2 },
  { id: 'zgroup', name: 'Order of a group element', subject: 'Discrete Mathematics', href: '/lab/zgroup', difficulty: 2 },
  { id: 'opcodes', name: 'Expanding opcodes', subject: 'Computer Organisation', href: '/lab/opcodes', difficulty: 2 },
  { id: 'icocomo', name: 'Intermediate COCOMO', subject: 'Software Engineering', href: '/lab/icocomo', difficulty: 2 },
  { id: 'thincyl', name: 'Thin cylinders', subject: 'Mechanics of Solids', href: '/lab/thincyl', difficulty: 2 },
  { id: 'recovery', name: 'Log-based recovery', subject: 'Database Management Systems', href: '/lab/recovery', difficulty: 2 },
  { id: 'ucp', name: 'Use case points', subject: 'Software Engineering', href: '/lab/ucp', difficulty: 2 },
  { id: 'aliasing', name: 'Sampling and aliasing', subject: 'Signals and Systems', href: '/lab/aliasing', difficulty: 1 },
  { id: 'stardelta', name: 'Star–delta transformation', subject: 'Basic Electrical Engineering', href: '/lab/stardelta', difficulty: 2 },
  { id: 'ripple', name: 'Ripple counters', subject: 'Digital Electronics', href: '/lab/ripple', difficulty: 1 },
  { id: 'anova', name: 'One-way ANOVA', subject: 'Probability and Statistics', href: '/lab/anova', difficulty: 2 },
  { id: 'iterative', name: 'Jacobi and Gauss–Seidel', subject: 'Engineering Mathematics', href: '/lab/iterative', difficulty: 2 },
  { id: 'jet', name: 'Impact of jets', subject: 'Fluid Mechanics', href: '/lab/jet', difficulty: 2 },
  { id: 'iotransfer', name: 'Polling, interrupts and DMA', subject: 'Computer Organisation', href: '/lab/iotransfer', difficulty: 2 },
  { id: 'rtsched', name: 'Rate-monotonic scheduling', subject: 'Operating Systems', href: '/lab/rtsched', difficulty: 2 },
  { id: 'shaper', name: 'Leaky and token bucket', subject: 'Computer Networks', href: '/lab/shaper', difficulty: 2 },
  { id: 'pca', name: 'Principal component analysis', subject: 'Machine Learning', href: '/lab/pca', difficulty: 2 },
  { id: 'boxes', name: 'Objects into boxes', subject: 'Discrete Mathematics', href: '/lab/boxes', difficulty: 2 },
  { id: 'slr', name: 'SLR(1) parsing', subject: 'Theory of Computation', href: '/lab/slr', difficulty: 3 },
  { id: 'regex', name: 'Regular expressions', subject: 'Theory of Computation', href: '/lab/regex', difficulty: 2 },
  { id: 'evm', name: 'Earned value analysis', subject: 'Software Engineering', href: '/lab/evm', difficulty: 1 },
  { id: 'binomial', name: 'Binomial probability', subject: 'Probability and Statistics', href: '/lab/probability', difficulty: 2 },
  { id: 'beam', name: 'Beam reactions and bending moment', subject: 'Mechanics of Solids', href: '/lab/beam', difficulty: 2 },
  { id: 'gaswork', name: 'Work in a gas process', subject: 'Thermodynamics', href: '/lab/thermo', difficulty: 2 },
  { id: 'cycle', name: 'Cycle efficiency', subject: 'Thermodynamics', href: '/lab/thermo', difficulty: 1 },
  { id: 'reynolds', name: 'Reynolds number and head loss', subject: 'Fluid Mechanics', href: '/lab/fluid', difficulty: 2 },
  { id: 'bernoulli', name: "Bernoulli's equation", subject: 'Fluid Mechanics', href: '/lab/fluid', difficulty: 2 },
  { id: 'rlc', name: 'Series AC circuits', subject: 'Basic Electrical Engineering', href: '/lab/ac', difficulty: 2 },
  { id: 'mohr', name: 'Principal stresses', subject: 'Mechanics of Solids', href: '/lab/mohr', difficulty: 2 },
  { id: 'dft', name: '4-point DFT', subject: 'Signals and Systems', href: '/lab/dft', difficulty: 2 },
  { id: 'routh', name: 'Routh–Hurwitz stability', subject: 'Control Systems', href: '/lab/routh', difficulty: 3 },
  { id: 'conv', name: 'Discrete convolution', subject: 'Signals and Systems', href: '/lab/convolution', difficulty: 2 },
  { id: 'pumping', name: 'Pumping lemma', subject: 'Theory of Computation', href: '/lab/pumping', difficulty: 2 },
  { id: 'fpadd', name: 'Floating-point addition', subject: 'Computer Organisation', href: '/lab/fpadd', difficulty: 2 },
  { id: 'lossless', name: 'Lossless join decomposition', subject: 'Database Management Systems', href: '/lab/lossless', difficulty: 2 },
  { id: 'putnam', name: 'Putnam resource allocation model', subject: 'Software Engineering', href: '/lab/putnam', difficulty: 2 },
  { id: 'funcmap', name: 'One-one and onto functions', subject: 'Discrete Mathematics', href: '/lab/funcmap', difficulty: 1 },
  { id: 'complexnum', name: 'Complex numbers and De Moivre', subject: 'Engineering Mathematics', href: '/lab/complexnum', difficulty: 2 },
  { id: 'backprop', name: 'Backpropagation step', subject: 'Machine Learning', href: '/lab/backprop', difficulty: 3 },
  { id: 'waitfor', name: 'Deadlock detection', subject: 'Operating Systems', href: '/lab/waitfor', difficulty: 2 },
  { id: 'vibration', name: 'Damped free vibration', subject: 'Engineering Mechanics', href: '/lab/vibration', difficulty: 2 },
  { id: 'statespace', name: 'Controllability and observability', subject: 'Control Systems', href: '/lab/statespace', difficulty: 2 },
  { id: 'adc', name: 'Successive-approximation ADC', subject: 'Digital Logic', href: '/lab/adc', difficulty: 2 },
  { id: 'pfc', name: 'Power factor correction', subject: 'Basic Electrical Engineering', href: '/lab/pfc', difficulty: 2 },
  { id: 'notch', name: 'Notches and weirs', subject: 'Fluid Mechanics', href: '/lab/notch', difficulty: 2 },
  { id: 'infoflow', name: 'Information flow metrics', subject: 'Software Engineering', href: '/lab/infoflow', difficulty: 2 },
  { id: 'lpm', name: 'Longest prefix match', subject: 'Computer Networks', href: '/lab/lpm', difficulty: 2 },
  { id: 'deadprev', name: 'Wait-die and wound-wait', subject: 'Database Management Systems', href: '/lab/deadprev', difficulty: 2 },
  { id: 'distfit', name: 'Fitting binomial and Poisson', subject: 'Probability and Statistics', href: '/lab/distfit', difficulty: 2 },
  { id: 'hazards', name: 'Pipeline hazards and forwarding', subject: 'Computer Organisation', href: '/lab/hazards', difficulty: 2 },
  { id: 'lexer', name: 'Counting tokens', subject: 'Theory of Computation', href: '/lab/lexer', difficulty: 1 },
  { id: 'quant', name: 'Nested quantifiers', subject: 'Discrete Mathematics', href: '/lab/quantifier', difficulty: 2 },
  { id: 'truss', name: 'Truss member forces', subject: 'Engineering Mechanics', href: '/lab/truss', difficulty: 2 },
  { id: 'hydro', name: 'Hydrostatic force on a plane', subject: 'Fluid Mechanics', href: '/lab/hydrostatic', difficulty: 2 },
  { id: 'buddy', name: 'Buddy system allocation', subject: 'Operating Systems', href: '/lab/buddy', difficulty: 2 },
  { id: 'spearman', name: 'Spearman rank correlation', subject: 'Probability and Statistics', href: '/lab/spearman', difficulty: 1 },
  { id: 'mdp', name: 'Value iteration (grid world)', subject: 'Machine Learning', href: '/lab/mdp', difficulty: 2 },
  { id: 'extrema', name: 'Maxima and minima of f(x, y)', subject: 'Engineering Mathematics', href: '/lab/extrema', difficulty: 2 },
  { id: 'induction', name: 'Induction motor slip and torque', subject: 'Basic Electrical Engineering', href: '/lab/induction', difficulty: 2 },
  { id: 'seqana', name: 'Sequential circuit analysis', subject: 'Digital Electronics', href: '/lab/seqana', difficulty: 2 },
  { id: 'laplace', name: 'Inverse Laplace by partial fractions', subject: 'Control Systems', href: '/lab/laplace', difficulty: 2 },
  { id: 'arqsim', name: 'Go-Back-N and Selective Repeat transmissions', subject: 'Computer Networks', href: '/lab/arq', difficulty: 2 },
  { id: 'mgl', name: 'Multiple granularity locking', subject: 'Database Management Systems', href: '/lab/mgl', difficulty: 2 },
  { id: 'prufer', name: 'Prüfer codes of labelled trees', subject: 'Discrete Mathematics', href: '/lab/prufer', difficulty: 2 },
  { id: 'opprec', name: 'Operator-precedence parsing', subject: 'Theory of Computation', href: '/lab/opprec', difficulty: 2 },
  { id: 'micro', name: 'Microinstruction width', subject: 'Computer Organisation', href: '/lab/microinstr', difficulty: 2 },
  { id: 'dre', name: 'Defect removal efficiency', subject: 'Software Engineering', href: '/lab/dre', difficulty: 1 },
  { id: 'stp', name: 'Spanning Tree Protocol', subject: 'Computer Networks', href: '/lab/stp', difficulty: 2 },
  { id: 'buckingham', name: 'Buckingham π theorem', subject: 'Fluid Mechanics', href: '/lab/buckingham', difficulty: 2 },
  { id: 'vecfield', name: 'Divergence and curl', subject: 'Engineering Mathematics', href: '/lab/vecfield', difficulty: 2 },
  { id: 'workingset', name: 'Working-set model', subject: 'Operating Systems', href: '/lab/workingset', difficulty: 2 },
  { id: 'superposition', name: 'Superposition theorem', subject: 'Circuit Theory', href: '/lab/superposition', difficulty: 2 },
  { id: 'fourbar', name: 'Four-bar linkage positions', subject: 'Engineering Mechanics', href: '/lab/fourbar', difficulty: 2 },
  { id: 'hclust', name: 'Hierarchical clustering', subject: 'Machine Learning', href: '/lab/hclust', difficulty: 2 },
  { id: 'sthazard', name: 'Static-1 hazards', subject: 'Digital Electronics', href: '/lab/sthazard', difficulty: 2 },
  { id: 'proptest', name: 'Test for a proportion', subject: 'Probability and Statistics', href: '/lab/proptest', difficulty: 1 },
  { id: 'firwin', name: 'FIR filter coefficients by windowing', subject: 'Signals and Systems', href: '/lab/firwin', difficulty: 2 },
  { id: 'linhash', name: 'Linear hashing', subject: 'Database Management Systems', href: '/lab/linhash', difficulty: 2 },
  { id: 'interleave', name: 'Memory interleaving', subject: 'Computer Organisation', href: '/lab/interleave', difficulty: 2 },
  { id: 'liveness', name: 'Live-variable analysis', subject: 'Theory of Computation', href: '/lab/liveness', difficulty: 2 },
  { id: 'coverage', name: 'Test coverage of a program', subject: 'Software Engineering', href: '/lab/coverage', difficulty: 2 },
  { id: 'isomorph', name: 'Graph isomorphism', subject: 'Discrete Mathematics', href: '/lab/isomorph', difficulty: 2 },
  { id: 'dbscan', name: 'DBSCAN clustering', subject: 'Machine Learning', href: '/lab/dbscan', difficulty: 2 },
  { id: 'peterson', name: "Peterson's algorithm", subject: 'Operating Systems', href: '/lab/peterson', difficulty: 2 },
  { id: 'qm', name: 'Quine–McCluskey method', subject: 'Digital Logic', href: '/lab/qm', difficulty: 3 },
  { id: 'cam', name: 'Cam follower motion', subject: 'Engineering Mechanics', href: '/lab/cam', difficulty: 2 },
  { id: 'zener', name: 'Zener diode regulator', subject: 'Basic Electrical Engineering', href: '/lab/zener', difficulty: 2 },
  { id: 'radiation', name: 'Radiation between grey surfaces', subject: 'Thermodynamics', href: '/lab/radiation', difficulty: 2 },
  { id: 'butter', name: 'Butterworth filter design', subject: 'Signals and Systems', href: '/lab/butterworth', difficulty: 2 },
  { id: 'ftest', name: 'F-test for two variances', subject: 'Probability and Statistics', href: '/lab/ftest', difficulty: 2 },
  { id: 'burndown', name: 'Sprint burndown', subject: 'Software Engineering', href: '/lab/burndown', difficulty: 1 },
  { id: 'writepol', name: 'Cache write policies', subject: 'Computer Organisation', href: '/lab/writepol', difficulty: 2 },
  { id: 'gram', name: 'Gram–Schmidt orthogonalisation', subject: 'Linear Algebra', href: '/lab/gramschmidt', difficulty: 2 },
  { id: 'twopc', name: 'Two-phase commit', subject: 'Databases', href: '/lab/twopc', difficulty: 1 },
  { id: 'linkstate', name: 'Link-state routing', subject: 'Computer Networks', href: '/lab/linkstate', difficulty: 2 },
  { id: 'tocnf', name: 'Chomsky normal form', subject: 'Theory of Computation', href: '/lab/tocnf', difficulty: 2 },
  { id: 'nhrec', name: 'Non-homogeneous recurrence', subject: 'Discrete Mathematics', href: '/lab/nhrec', difficulty: 2 },
  { id: 'mesh', name: 'Mesh analysis', subject: 'Circuit Theory', href: '/lab/mesh', difficulty: 2 },
  { id: 'pipes', name: 'Pipes in series and parallel', subject: 'Fluid Mechanics', href: '/lab/pipes', difficulty: 2 },
  { id: 'leadlag', name: 'Lead and lag compensators', subject: 'Control Systems', href: '/lab/leadlag', difficulty: 2 },
  { id: 'mlfq', name: 'Multilevel feedback queue', subject: 'Operating Systems', href: '/lab/mlfq', difficulty: 3 },
  { id: 'screwjack', name: 'Screw jack', subject: 'Engineering Mechanics', href: '/lab/screwjack', difficulty: 2 },
  { id: 'dac', name: 'R-2R and weighted DACs', subject: 'Digital Logic', href: '/lab/dac', difficulty: 1 },
  { id: 'apriori', name: 'Apriori: support, confidence and lift', subject: 'Machine Learning', href: '/lab/apriori', difficulty: 2 },
  { id: 'rtt', name: 'TCP RTT estimate and timeout', subject: 'Computer Networks', href: '/lab/rttest', difficulty: 2 },
  { id: 'bpred', name: 'Branch prediction', subject: 'Computer Organisation', href: '/lab/bpred', difficulty: 2 },
  { id: 'spc', name: 'X̄ and R control charts', subject: 'Probability and Statistics', href: '/lab/spc', difficulty: 2 },
  { id: 'power', name: 'Power method', subject: 'Engineering Mathematics', href: '/lab/powermethod', difficulty: 2 },
  { id: 'risk', name: 'Risk exposure and leverage', subject: 'Software Engineering', href: '/lab/riskexp', difficulty: 1 },
  { id: 'qsize', name: 'Query size estimation', subject: 'Database Management Systems', href: '/lab/qsize', difficulty: 2 },
  { id: 'dfaprod', name: 'Product of two DFAs', subject: 'Theory of Computation', href: '/lab/dfaproduct', difficulty: 2 },
  { id: 'argcheck', name: 'Validity of arguments', subject: 'Discrete Mathematics', href: '/lab/argcheck', difficulty: 1 },
  { id: 'deflect', name: 'Beam deflection', subject: 'Mechanics of Solids', href: '/lab/deflect', difficulty: 2 },
  { id: 'hmm', name: 'Viterbi decoding', subject: 'Machine Learning', href: '/lab/viterbi', difficulty: 2 },
  { id: 'statemin', name: 'State reduction', subject: 'Digital Logic', href: '/lab/statemin', difficulty: 2 },
  { id: 'nozzle', name: 'Nozzle flow', subject: 'Thermodynamics', href: '/lab/nozzle', difficulty: 2 },
  { id: 'rw', name: 'Readers–writers problem', subject: 'Operating Systems', href: '/lab/readwrite', difficulty: 2 },
  { id: 'cayley', name: 'Cayley–Hamilton theorem', subject: 'Engineering Mathematics', href: '/lab/cayley', difficulty: 2 },
  { id: 'mason', name: "Mason's gain formula", subject: 'Control Systems', href: '/lab/mason', difficulty: 3 },
  { id: 'dtable', name: 'Decision-table testing', subject: 'Software Engineering', href: '/lab/dtable', difficulty: 2 },
  { id: 'http', name: 'HTTP response time', subject: 'Computer Networks', href: '/lab/http', difficulty: 2 },
  { id: 'moredist', name: 'Geometric, hypergeometric and exponential', subject: 'Probability and Statistics', href: '/lab/moredist', difficulty: 2 },
  { id: 'dcmachine', name: 'DC motor and generator EMF', subject: 'Basic Electrical Engineering', href: '/lab/dcmachine', difficulty: 2 },
  { id: 'incexc', name: 'Counting multiples by inclusion–exclusion', subject: 'Discrete Mathematics', href: '/lab/incexc', difficulty: 2 },
  { id: 'regalloc', name: 'Register allocation by graph colouring', subject: 'Theory of Computation', href: '/lab/regalloc', difficulty: 2 },
  { id: 'groupby', name: 'GROUP BY and HAVING', subject: 'Database Management Systems', href: '/lab/groupby', difficulty: 1 },
  { id: 'memlayout', name: 'Struct padding and byte order', subject: 'Computer Organisation', href: '/lab/memlayout', difficulty: 1 },
  { id: 'cnn', name: 'CNN convolution layer', subject: 'Machine Learning', href: '/lab/cnnconv', difficulty: 2 },
  { id: 'diskacc', name: 'Disk capacity and access time', subject: 'Operating Systems', href: '/lab/diskaccess', difficulty: 1 },
  { id: 'logicfam', name: 'Noise margin and fan-out', subject: 'Digital Logic', href: '/lab/logicfam', difficulty: 1 },
  { id: 'hydjump', name: 'Hydraulic jump', subject: 'Fluid Mechanics', href: '/lab/hydjump', difficulty: 2 },
  { id: 'helspring', name: 'Helical spring', subject: 'Mechanics of Solids', href: '/lab/helspring', difficulty: 2 },
  { id: 'circconv', name: 'Circular convolution', subject: 'Signals and Systems', href: '/lab/circconv', difficulty: 2 },
  { id: 'reldiv', name: 'Relational division', subject: 'Database Management Systems', href: '/lab/reldiv', difficulty: 2 },
  { id: 'clipper', name: 'Diode clippers and clampers', subject: 'Basic Electrical Engineering', href: '/lab/clipper', difficulty: 2 },
  { id: 'stateelim', name: 'DFA to regular expression', subject: 'Theory of Computation', href: '/lab/stateelim', difficulty: 3 },
  { id: 'addrcode', name: 'Zero- to three-address code', subject: 'Computer Organisation', href: '/lab/addrcode', difficulty: 2 },
  { id: 'pairwise', name: 'Pairwise testing', subject: 'Software Engineering', href: '/lab/pairwise', difficulty: 2 },
  { id: 'ipv6', name: 'IPv6 addresses', subject: 'Computer Networks', href: '/lab/ipv6', difficulty: 1 },
  { id: 'stable', name: 'Stable matching', subject: 'Discrete Mathematics', href: '/lab/stable', difficulty: 2 },
  { id: 'ode2', name: 'Second-order linear ODEs', subject: 'Engineering Mathematics', href: '/lab/ode2', difficulty: 2 },
  { id: 'moments', name: 'Moments, skewness and kurtosis', subject: 'Probability and Statistics', href: '/lab/moments', difficulty: 2 },
  { id: 'friction', name: 'Friction on an incline', subject: 'Engineering Mechanics', href: '/lab/friction', difficulty: 2 },
  { id: 'mutual', name: 'Mutual inductance', subject: 'Basic Electrical Engineering', href: '/lab/mutual', difficulty: 2 },
  { id: 'engine', name: 'IC engine performance', subject: 'Thermodynamics', href: '/lab/engine', difficulty: 2 },
  { id: 'roc', name: 'ROC curve and AUC', subject: 'Machine Learning', href: '/lab/roc', difficulty: 2 },
  { id: 'segmem', name: 'Segmentation', subject: 'Operating Systems', href: '/lab/segmentation', difficulty: 1 },
  { id: 'prienc', name: 'Priority encoder', subject: 'Digital Logic', href: '/lab/prienc', difficulty: 1 },
  { id: 'sigops', name: 'Signal operations', subject: 'Signals and Systems', href: '/lab/sigops', difficulty: 1 },
  { id: 'mutation', name: 'Mutation testing', subject: 'Software Engineering', href: '/lab/mutation', difficulty: 2 },
  { id: 'nat', name: 'NAT translation', subject: 'Computer Networks', href: '/lab/nat', difficulty: 1 },
  { id: 'mesi', name: 'MESI cache coherence', subject: 'Computer Organisation', href: '/lab/mesi', difficulty: 2 },
  { id: 'spantree', name: 'Counting spanning trees', subject: 'Discrete Mathematics', href: '/lab/spantree', difficulty: 2 },
  { id: 'extsort', name: 'External merge sort', subject: 'Database Management Systems', href: '/lab/extsort', difficulty: 2 },
  { id: 'mreg', name: 'Multiple regression', subject: 'Probability and Statistics', href: '/lab/mreg', difficulty: 3 },
  { id: 'mealymoore', name: 'Mealy and Moore conversion', subject: 'Theory of Computation', href: '/lab/mealymoore', difficulty: 2 },
  { id: 'quadform', name: 'Quadratic forms', subject: 'Engineering Mathematics', href: '/lab/quadform', difficulty: 2 },
  { id: 'forktree', name: 'fork() process count', subject: 'Operating Systems', href: '/lab/forktree', difficulty: 2 },
  { id: 'clutch', name: 'Friction clutches', subject: 'Engineering Mechanics', href: '/lab/clutch', difficulty: 2 },
  { id: 'pagerank', name: 'PageRank', subject: 'Machine Learning', href: '/lab/pagerank', difficulty: 2 },
  { id: 'contrv', name: 'Continuous random variables', subject: 'Probability and Statistics', href: '/lab/contrv', difficulty: 2 },
  { id: 'merge3', name: 'Three-way merge', subject: 'Software Engineering', href: '/lab/merge3', difficulty: 2 },
  { id: 'mvt', name: 'Mean value theorems', subject: 'Engineering Mathematics', href: '/lab/mvt', difficulty: 2 },
  { id: 'switching', name: 'Circuit, message and packet switching', subject: 'Computer Networks', href: '/lab/switching', difficulty: 2 },
  { id: 'fdequiv', name: 'Equivalent FD sets', subject: 'Database Management Systems', href: '/lab/fdequiv', difficulty: 2 },
  { id: 'havel', name: 'Graphic sequences (Havel–Hakimi)', subject: 'Discrete Mathematics', href: '/lab/havel', difficulty: 2 },
  { id: 'ambiguity', name: 'Parse trees and ambiguity', subject: 'Theory of Computation', href: '/lab/ambiguity', difficulty: 2 },
  { id: 'bitpair', name: 'Bit-pair recoding', subject: 'Computer Organisation', href: '/lab/bitpair', difficulty: 2 },
  { id: 'rbtree', name: 'Red–black tree insertion', subject: 'Data Structures', href: '/lab/rbtree', difficulty: 3 },
  { id: 'balancing', name: 'Balancing rotating masses', subject: 'Engineering Mechanics', href: '/lab/balancing', difficulty: 2 },
  { id: 'magcircuit', name: 'Magnetic circuits', subject: 'Basic Electrical Engineering', href: '/lab/magcircuit', difficulty: 2 },
  { id: 'sevenseg', name: 'Seven-segment decoder', subject: 'Digital Logic', href: '/lab/sevenseg', difficulty: 2 },
  { id: 'softmax', name: 'Softmax and cross-entropy', subject: 'Machine Learning', href: '/lab/softmax', difficulty: 2 },
  { id: 'xcorr', name: 'Cross-correlation', subject: 'Signals and Systems', href: '/lab/xcorr', difficulty: 2 },
  { id: 'ptlevels', name: 'Multilevel page tables', subject: 'Operating Systems', href: '/lab/ptlevels', difficulty: 2 },
  { id: 'bplus', name: 'B+ tree insertion', subject: 'Database Management Systems', href: '/lab/bplustree', difficulty: 2 },
  { id: 'codedist', name: 'Hamming distance of a code', subject: 'Computer Networks', href: '/lab/codedist', difficulty: 1 },
  { id: 'metacentre', name: 'Metacentric height', subject: 'Fluid Mechanics', href: '/lab/metacentre', difficulty: 2 },
  { id: 'betagamma', name: 'Beta and gamma functions', subject: 'Engineering Mathematics', href: '/lab/betagamma', difficulty: 2 },
  { id: 'catalan', name: 'Catalan numbers', subject: 'Discrete Mathematics', href: '/lab/catalan', difficulty: 2 },
  { id: 'wallace', name: 'Wallace tree multiplier', subject: 'Computer Organisation', href: '/lab/wallace', difficulty: 2 },
  { id: 'apfd', name: 'Test case prioritisation (APFD)', subject: 'Software Engineering', href: '/lab/apfd', difficulty: 2 },
  { id: 'reachdef', name: 'Reaching definitions', subject: 'Theory of Computation', href: '/lab/reachdef', difficulty: 3 },
  { id: 'contab', name: 'Chi-square test of independence', subject: 'Probability and Statistics', href: '/lab/contab', difficulty: 2 },
  { id: 'skiplist', name: 'Skip list search', subject: 'Data Structures', href: '/lab/skiplist', difficulty: 2 },
  { id: 'thickcyl', name: 'Thick cylinders (Lamé)', subject: 'Mechanics of Solids', href: '/lab/thickcyl', difficulty: 2 },
  { id: 'jury', name: 'Jury stability test', subject: 'Control Systems', href: '/lab/jury', difficulty: 3 },
  { id: 'blayer', name: 'Flat-plate boundary layer', subject: 'Fluid Mechanics', href: '/lab/blayer', difficulty: 2 },
  { id: 'genetic', name: 'Genetic algorithm', subject: 'Artificial Intelligence', href: '/lab/genetic', difficulty: 2 },
  { id: 'cpump', name: 'Centrifugal pumps', subject: 'Fluid Mechanics', href: '/lab/cpump', difficulty: 2 },
  { id: 'nyquist', name: 'Nyquist stability', subject: 'Control Systems', href: '/lab/nyquist', difficulty: 3 },
  { id: 'nodal', name: 'Nodal analysis', subject: 'Circuit Theory', href: '/lab/nodal', difficulty: 2 },
  { id: 'fftiming', name: 'Flip-flop setup and hold timing', subject: 'Digital Logic', href: '/lab/fftiming', difficulty: 2 },
  { id: 'priinv', name: 'Priority inversion', subject: 'Operating Systems', href: '/lab/priinv', difficulty: 2 },
  { id: 'timer555', name: '555 timer', subject: 'Circuit Theory', href: '/lab/timer555', difficulty: 1 },
  { id: 'chebyshev', name: 'Chebyshev and Markov inequalities', subject: 'Probability and Statistics', href: '/lab/chebyshev', difficulty: 1 },
  { id: 'magcomp', name: 'Magnitude comparator', subject: 'Digital Logic', href: '/lab/magcomp', difficulty: 1 },
  { id: 'genfunc', name: 'Generating functions', subject: 'Discrete Mathematics', href: '/lab/genfunc', difficulty: 2 },
  { id: 'countinf', name: 'Count to infinity', subject: 'Computer Networks', href: '/lab/countinf', difficulty: 2 },
  { id: 'occ', name: 'Optimistic concurrency control', subject: 'Database Management Systems', href: '/lab/occ', difficulty: 2 },
  { id: 'heateq', name: 'Heat equation (finite differences)', subject: 'Engineering Mathematics', href: '/lab/heateq', difficulty: 2 },
  { id: 'availexpr', name: 'Available expressions', subject: 'Theory of Computation', href: '/lab/availexpr', difficulty: 3 },
  { id: 'sttest', name: 'State transition testing', subject: 'Software Engineering', href: '/lab/sttest', difficulty: 2 },
  { id: 'restable', name: 'Reservation tables and MAL', subject: 'Computer Organisation', href: '/lab/restable', difficulty: 3 },
  { id: 'rabinkarp', name: 'Rabin–Karp rolling hash', subject: 'Algorithms', href: '/lab/rabinkarp', difficulty: 2 },
  { id: 'governor', name: 'Porter governor', subject: 'Engineering Mechanics', href: '/lab/governor', difficulty: 2 },
  { id: 'cyclic', name: 'Cyclic codes', subject: 'Computer Networks', href: '/lab/cycliccode', difficulty: 2 },
  { id: 'boyermoore', name: 'Boyer–Moore shifts', subject: 'Algorithms', href: '/lab/boyermoore', difficulty: 2 },
  { id: 'poleplace', name: 'Pole placement by state feedback', subject: 'Control Systems', href: '/lab/poleplace', difficulty: 3 },
  { id: 'tankdrain', name: 'Draining a tank through an orifice', subject: 'Fluid Mechanics', href: '/lab/tankdrain', difficulty: 2 },
  { id: 'fisherlda', name: "Fisher's linear discriminant", subject: 'Machine Learning', href: '/lab/fisherlda', difficulty: 3 },
  { id: 'lcom', name: 'Class cohesion (LCOM)', subject: 'Software Engineering', href: '/lab/lcom', difficulty: 2 },
  { id: 'bully', name: 'Bully election', subject: 'Operating Systems', href: '/lab/bully', difficulty: 2 },
  { id: 'romberg', name: 'Romberg integration', subject: 'Engineering Mathematics', href: '/lab/romberg', difficulty: 2 },
  { id: 'gaussquad', name: 'Gaussian quadrature', subject: 'Engineering Mathematics', href: '/lab/gaussquad', difficulty: 2 },
  { id: 'birthday', name: 'Birthday problem', subject: 'Probability and Statistics', href: '/lab/birthday', difficulty: 2 },
  { id: 'chrompoly', name: 'Chromatic polynomial', subject: 'Discrete Mathematics', href: '/lab/chrompoly', difficulty: 2 },
  { id: 'schmitt', name: 'Schmitt trigger thresholds', subject: 'Basic Electrical Engineering', href: '/lab/schmitt', difficulty: 2 },
  { id: 'pla', name: 'PLA product terms', subject: 'Digital Logic', href: '/lab/pla', difficulty: 3 },
  { id: 'renaming', name: 'Data dependences and renaming', subject: 'Computer Organisation', href: '/lab/renaming', difficulty: 2 },
  { id: 'sethi', name: 'Sethi–Ullman labels', subject: 'Theory of Computation', href: '/lab/sethiullman', difficulty: 2 },
  { id: 'nulls', name: 'NULLs in a WHERE clause', subject: 'Database Management Systems', href: '/lab/nulls', difficulty: 2 },
  { id: 'mosfet', name: 'MOSFET operating point', subject: 'Basic Electrical Engineering', href: '/lab/mosfet', difficulty: 2 },
  { id: 'philosophers', name: 'Dining philosophers', subject: 'Operating Systems', href: '/lab/philosophers', difficulty: 2 },
  { id: 'adaboost', name: 'AdaBoost with stumps', subject: 'Machine Learning', href: '/lab/adaboost', difficulty: 2 },
  { id: 'momentdist', name: 'Moment distribution', subject: 'Mechanics of Solids', href: '/lab/momentdist', difficulty: 3 },
  { id: 'ammod', name: 'Amplitude modulation', subject: 'Signals and Systems', href: '/lab/ammod', difficulty: 1 },
  { id: 'mcdc', name: 'MCDC coverage', subject: 'Software Engineering', href: '/lab/mcdc', difficulty: 2 },
  { id: 'shock', name: 'Normal shock relations', subject: 'Fluid Mechanics', href: '/lab/shock', difficulty: 2 },
  { id: 'mle', name: 'Maximum likelihood estimates', subject: 'Probability and Statistics', href: '/lab/mle', difficulty: 2 },
  { id: 'bytestuff', name: 'Byte stuffing', subject: 'Computer Networks', href: '/lab/bytestuff', difficulty: 1 },
  { id: 'decoderfn', name: 'Functions on a decoder', subject: 'Digital Logic', href: '/lab/decoderfn', difficulty: 1 },
  { id: 'pigeonhole', name: 'Pigeonhole principle', subject: 'Discrete Mathematics', href: '/lab/pigeonhole', difficulty: 1 },
  { id: 'bitmapidx', name: 'Bitmap index', subject: 'Database Management Systems', href: '/lab/bitmapidx', difficulty: 1 },
  { id: 'basiccomp', name: 'Basic computer instruction cycle', subject: 'Computer Organisation', href: '/lab/basiccomp', difficulty: 2 },
  { id: 'sdt', name: 'Syntax-directed translation', subject: 'Theory of Computation', href: '/lab/sdt', difficulty: 2 },
  { id: 'flywheel', name: 'Flywheel and turning moment', subject: 'Engineering Mechanics', href: '/lab/flywheel', difficulty: 2 },
  { id: 'fmmod', name: 'Frequency modulation', subject: 'Signals and Systems', href: '/lab/fmmod', difficulty: 2 },
  { id: 'maxsub', name: "Kadane's maximum subarray", subject: 'Algorithms', href: '/lab/maxsub', difficulty: 1 },
  { id: 'settling', name: "Stokes' law and terminal velocity", subject: 'Fluid Mechanics', href: '/lab/settling', difficulty: 2 },
  { id: 'barber', name: 'Sleeping barber', subject: 'Operating Systems', href: '/lab/barber', difficulty: 2 },
  { id: 'fuzzy', name: 'Fuzzy inference', subject: 'Artificial Intelligence', href: '/lab/fuzzy', difficulty: 3 },
  { id: 'mannwhitney', name: 'Mann–Whitney U test', subject: 'Probability and Statistics', href: '/lab/mannwhitney', difficulty: 2 },
  { id: 'wilcoxon', name: 'Wilcoxon signed-rank test', subject: 'Probability and Statistics', href: '/lab/wilcoxon', difficulty: 2 },
  { id: 'txline', name: 'Transmission line performance', subject: 'Basic Electrical Engineering', href: '/lab/txline', difficulty: 2 },
  { id: 'pcp', name: 'Post correspondence problem', subject: 'Theory of Computation', href: '/lab/pcp', difficulty: 2 },
  { id: 'mvd', name: 'Multivalued dependencies and 4NF', subject: 'Database Management Systems', href: '/lab/mvd', difficulty: 2 },
  { id: 'tcpwin', name: 'Window scaling and sequence wrap-around', subject: 'Computer Networks', href: '/lab/tcpwin', difficulty: 2 },
  { id: 'dram', name: 'DRAM refresh', subject: 'Computer Organisation', href: '/lab/dram', difficulty: 1 },
  { id: 'nandnor', name: 'NAND-only and NOR-only circuits', subject: 'Digital Logic', href: '/lab/nandnor', difficulty: 2 },
  { id: 'impactload', name: 'Strain energy and impact loading', subject: 'Mechanics of Solids', href: '/lab/impactload', difficulty: 2 },
  { id: 'predcorr', name: 'Predictor–corrector methods', subject: 'Engineering Mathematics', href: '/lab/predcorr', difficulty: 3 },
  { id: 'burstpred', name: 'Burst prediction for SJF', subject: 'Operating Systems', href: '/lab/burstpred', difficulty: 1 },
  { id: 'hopfield', name: 'Hopfield network', subject: 'Machine Learning', href: '/lab/hopfield', difficulty: 2 },
  { id: 'histsel', name: 'Histogram estimates', subject: 'Database Management Systems', href: '/lab/histsel', difficulty: 2 },
  { id: 'linkbudget', name: 'Wireless link budget', subject: 'Computer Networks', href: '/lab/linkbudget', difficulty: 2 },
  { id: 'burnside', name: 'Necklaces and Burnside’s lemma', subject: 'Discrete Mathematics', href: '/lab/burnside', difficulty: 3 },
  { id: 'ruin', name: 'Gambler’s ruin', subject: 'Probability and Statistics', href: '/lab/ruin', difficulty: 2 },
  { id: 'exergy', name: 'Available energy and irreversibility', subject: 'Thermodynamics', href: '/lab/exergy', difficulty: 2 },
  { id: 'hull', name: 'Convex hull (Graham scan)', subject: 'Algorithms', href: '/lab/convexhull', difficulty: 2 },
  { id: 'netgraph', name: 'Tie-set and cut-set matrices', subject: 'Circuit Theory', href: '/lab/netgraph', difficulty: 2 },
  { id: 'peephole', name: 'Peephole optimisation', subject: 'Theory of Computation', href: '/lab/peephole', difficulty: 2 },
  { id: 'dataflow', name: 'Data-flow testing (du-pairs)', subject: 'Software Engineering', href: '/lab/dataflow', difficulty: 2 },
  { id: 'omega', name: 'Omega network routing', subject: 'Computer Organisation', href: '/lab/omega', difficulty: 2 },
  { id: 'fastadd', name: 'Carry-skip and carry-select adders', subject: 'Digital Logic', href: '/lab/fastadder', difficulty: 2 },
  { id: 'optbst', name: 'Optimal binary search tree', subject: 'Algorithms', href: '/lab/optbst', difficulty: 3 },
  { id: 'ac3', name: 'AC-3 arc consistency', subject: 'Artificial Intelligence', href: '/lab/arcconsistency', difficulty: 2 },
  { id: 'hungarian', name: 'Assignment problem (Hungarian method)', subject: 'Engineering Mathematics', href: '/lab/hungarian', difficulty: 2 },
  { id: 'openchannel', name: 'Open channel flow (Manning)', subject: 'Fluid Mechanics', href: '/lab/openchannel', difficulty: 2 },
  { id: 'digimod', name: 'Digital modulation (PSK and QAM)', subject: 'Signals and Systems', href: '/lab/digimod', difficulty: 2 },
  { id: 'stride', name: 'Stride and lottery scheduling', subject: 'Operating Systems', href: '/lab/stride', difficulty: 2 },
  { id: 'rivet', name: 'Riveted joints', subject: 'Engineering Mechanics', href: '/lab/rivet', difficulty: 2 },
  { id: 'kruskal', name: 'Kruskal–Wallis H test', subject: 'Probability and Statistics', href: '/lab/kruskal', difficulty: 2 },
  { id: 'hill', name: 'Hill cipher', subject: 'Computer Networks', href: '/lab/hill', difficulty: 2 },
  { id: 'acbridge', name: 'AC bridges', subject: 'Basic Electrical Engineering', href: '/lab/acbridge', difficulty: 2 },
  { id: 'scoreboard', name: 'Scoreboarding', subject: 'Computer Organisation', href: '/lab/scoreboard', difficulty: 3 },
  { id: 'arden', name: "Arden's theorem", subject: 'Theory of Computation', href: '/lab/arden', difficulty: 2 },
  { id: 'jmgo', name: 'Jelinski–Moranda and Goel–Okumoto', subject: 'Software Engineering', href: '/lab/jmgo', difficulty: 3 },
  { id: 'joinorder', name: 'Choosing a join order', subject: 'Database Management Systems', href: '/lab/joinorder', difficulty: 2 },
  { id: 'hall', name: "Bipartite matching and Hall's theorem", subject: 'Discrete Mathematics', href: '/lab/hall', difficulty: 2 },
  { id: 'ffwave', name: 'Latch and flip-flop waveforms', subject: 'Digital Logic', href: '/lab/ffwave', difficulty: 2 },
  { id: 'splay', name: 'Splay trees', subject: 'Data Structures', href: '/lab/splay', difficulty: 2 },
  { id: 'failtheory', name: 'Theories of failure', subject: 'Mechanics of Solids', href: '/lab/failtheory', difficulty: 2 },
  { id: 'cfs', name: 'Completely Fair Scheduler', subject: 'Operating Systems', href: '/lab/cfs', difficulty: 2 },
  { id: 'residue', name: 'Residue theorem', subject: 'Engineering Mathematics', href: '/lab/residue', difficulty: 3 },
  { id: 'qlearn', name: 'Q-learning update', subject: 'Machine Learning', href: '/lab/qlearn', difficulty: 2 },
  { id: 'syncgen', name: 'Alternator regulation (EMF method)', subject: 'Basic Electrical Engineering', href: '/lab/syncgen', difficulty: 2 },
  { id: 'playfair', name: 'Playfair cipher', subject: 'Computer Networks', href: '/lab/playfair', difficulty: 2 },
  { id: 'convpipe', name: 'Forced convection in a pipe', subject: 'Thermodynamics', href: '/lab/convpipe', difficulty: 2 },
  { id: 'kalman', name: 'Kalman filter', subject: 'Control Systems', href: '/lab/kalman', difficulty: 2 },
  { id: 'dabble', name: 'Double dabble (binary to BCD)', subject: 'Digital Logic', href: '/lab/dabble', difficulty: 1 },
  { id: 'bootstrap', name: 'Bootstrap confidence interval', subject: 'Probability and Statistics', href: '/lab/bootstrap', difficulty: 2 },
  { id: 'semijoin', name: 'Semijoin transfer cost', subject: 'Database Management Systems', href: '/lab/semijoin', difficulty: 2 },
  { id: 'busarb', name: 'Bus arbitration', subject: 'Computer Organisation', href: '/lab/busarb', difficulty: 2 },
  { id: 'maintindex', name: 'Maintainability index', subject: 'Software Engineering', href: '/lab/maintindex', difficulty: 1 },
  { id: 'planar', name: 'Euler’s formula for planar graphs', subject: 'Discrete Mathematics', href: '/lab/planar', difficulty: 1 },
  { id: 'actrec', name: 'Access and control links', subject: 'Theory of Computation', href: '/lab/actrec', difficulty: 2 },
  { id: 'ricart', name: 'Ricart–Agrawala mutual exclusion', subject: 'Operating Systems', href: '/lab/ricart', difficulty: 2 },
  { id: 'weld', name: 'Fillet welded joints', subject: 'Engineering Mechanics', href: '/lab/weld', difficulty: 2 },
  { id: 'lzw', name: 'LZW compression', subject: 'Algorithms', href: '/lab/lzw', difficulty: 2 },
  { id: 'overfit', name: 'Overfitting and cross-validation', subject: 'Machine Learning', href: '/lab/overfit', difficulty: 2 },
  { id: 'kstest', name: 'Kolmogorov–Smirnov test', subject: 'Probability and Statistics', href: '/lab/kstest', difficulty: 2 },
  { id: 'waterhammer', name: 'Water hammer', subject: 'Fluid Mechanics', href: '/lab/waterhammer', difficulty: 2 },
  { id: 'maxmin', name: 'Max-min fair sharing', subject: 'Computer Networks', href: '/lab/maxmin', difficulty: 2 },
  { id: 'ceamp', name: 'Common-emitter amplifier', subject: 'Basic Electrical Engineering', href: '/lab/ceamp', difficulty: 2 },
  { id: 'ckmetrics', name: 'Chidamber–Kemerer metrics', subject: 'Software Engineering', href: '/lab/ckmetrics', difficulty: 2 },
  { id: 'impinv', name: 'Impulse invariance', subject: 'Signals and Systems', href: '/lab/impinv', difficulty: 2 },
  { id: 'revolve', name: 'Solids of revolution', subject: 'Engineering Mathematics', href: '/lab/revolve', difficulty: 2 },
  { id: 'secded', name: 'SEC-DED memory error correction', subject: 'Computer Organisation', href: '/lab/secded', difficulty: 2 },
  { id: 'primality', name: 'Fermat and Miller–Rabin tests', subject: 'Discrete Mathematics', href: '/lab/primality', difficulty: 2 },
  { id: 'bcdadder', name: 'BCD adder', subject: 'Digital Logic', href: '/lab/bcdadder', difficulty: 1 },
  { id: 'lalr', name: 'CLR(1) and LALR(1) parsing', subject: 'Theory of Computation', href: '/lab/lalr', difficulty: 3 },
  { id: 'aries', name: 'ARIES recovery', subject: 'Database Management Systems', href: '/lab/aries', difficulty: 3 },
  { id: 'chaining', name: 'Forward and backward chaining', subject: 'Artificial Intelligence', href: '/lab/chaining', difficulty: 2 },
  { id: 'rosette', name: 'Strain rosettes', subject: 'Mechanics of Solids', href: '/lab/rosette', difficulty: 2 },
  { id: 'insulation', name: 'Critical radius of insulation', subject: 'Thermodynamics', href: '/lab/insulation', difficulty: 2 },
  { id: 'kanban', name: 'Cumulative flow and Little’s law', subject: 'Software Engineering', href: '/lab/kanban', difficulty: 1 },
  { id: 'recapture', name: 'Capture–recapture defect estimate', subject: 'Software Engineering', href: '/lab/recapture', difficulty: 1 },
  { id: 'josephus', name: 'Josephus problem', subject: 'Discrete Mathematics', href: '/lab/josephus', difficulty: 2 },
  { id: 'fixedpt', name: 'Fixed-point iteration', subject: 'Engineering Mathematics', href: '/lab/fixedpoint', difficulty: 2 },
  { id: 'pathvec', name: 'Path-vector routing', subject: 'Computer Networks', href: '/lab/pathvector', difficulty: 2 },
  { id: 'blockopt', name: 'Basic-block optimisation', subject: 'Theory of Computation', href: '/lab/blockopt', difficulty: 2 },
  { id: 'barrel', name: 'Barrel shifter', subject: 'Digital Logic', href: '/lab/barrel', difficulty: 1 },
  { id: 'wattmeter', name: 'Two-wattmeter method', subject: 'Basic Electrical Engineering', href: '/lab/wattmeter', difficulty: 2 },
  { id: 'superkey', name: 'Counting superkeys', subject: 'Database Management Systems', href: '/lab/superkey', difficulty: 2 },
  { id: 'interrupts', name: 'Interrupt priority and nesting', subject: 'Computer Organisation', href: '/lab/interrupts', difficulty: 2 },
  { id: 'bearing', name: 'Rolling bearing life', subject: 'Engineering Mechanics', href: '/lab/bearing', difficulty: 2 },
  { id: 'nqueens', name: 'N-Queens backtracking', subject: 'Data Structures', href: '/lab/nqueens', difficulty: 2 },
  { id: 'doubleint', name: 'Double integrals over a region', subject: 'Engineering Mathematics', href: '/lab/doubleint', difficulty: 2 },
  { id: 'filealloc', name: 'File allocation methods', subject: 'Operating Systems', href: '/lab/filealloc', difficulty: 2 },
  { id: 'cutvertex', name: 'Cut vertices and bridges', subject: 'Discrete Mathematics', href: '/lab/cutvertex', difficulty: 2 },
  { id: 'lumped', name: 'Lumped heat capacity', subject: 'Thermodynamics', href: '/lab/lumped', difficulty: 2 },
  { id: 'deltamod', name: 'Delta modulation', subject: 'Signals and Systems', href: '/lab/deltamod', difficulty: 2 },
  { id: 'bilinear', name: 'Bilinear transform', subject: 'Signals and Systems', href: '/lab/bilinear', difficulty: 2 },
  { id: 'svm', name: 'Support vector machine', subject: 'Machine Learning', href: '/lab/svm', difficulty: 2 },
  { id: 'ecc', name: 'Elliptic curve keys', subject: 'Computer Networks', href: '/lab/ecc', difficulty: 3 },
  { id: 'arithcode', name: 'Arithmetic coding intervals', subject: 'Algorithms', href: '/lab/arithcode', difficulty: 2 },
  { id: 'attention', name: 'Self-attention weights', subject: 'Machine Learning', href: '/lab/attention', difficulty: 3 },
  { id: 'epicyclic', name: 'Epicyclic gear speeds', subject: 'Engineering Mechanics', href: '/lab/epicyclic', difficulty: 2 },
  { id: 'npv', name: 'Project cash flow: NPV', subject: 'Software Engineering', href: '/lab/npv', difficulty: 2 },
  { id: 'isolation', name: 'SQL isolation levels', subject: 'Database Management Systems', href: '/lab/isolation', difficulty: 2 },
  { id: 'dcdc', name: 'Buck and boost converters', subject: 'Basic Electrical Engineering', href: '/lab/dcdc', difficulty: 2 },
  { id: 'tomasulo', name: 'Tomasulo timing', subject: 'Computer Organisation', href: '/lab/tomasulo', difficulty: 3 },
  { id: 'bdd', name: 'Decision diagram size', subject: 'Digital Logic', href: '/lab/bdd', difficulty: 3 },
  { id: 'fileperm', name: 'File permissions', subject: 'Operating Systems', href: '/lab/fileperm', difficulty: 1 },
  { id: 'permcycle', name: 'Permutation cycles', subject: 'Discrete Mathematics', href: '/lab/permcycle', difficulty: 2 },
  { id: 'anova2', name: 'Two-way ANOVA', subject: 'Probability and Statistics', href: '/lab/anova2', difficulty: 3 },
  { id: 'compand', name: 'Companding', subject: 'Signals and Systems', href: '/lab/compand', difficulty: 2 },
  { id: 'backpatch', name: 'Backpatching jumps', subject: 'Theory of Computation', href: '/lab/backpatch', difficulty: 3 },
  { id: 'spline', name: 'Cubic splines', subject: 'Engineering Mathematics', href: '/lab/spline', difficulty: 3 },
  { id: 'maxflow', name: 'Maximum flow', subject: 'Algorithms', href: '/lab/maxflow', difficulty: 3 },
  { id: 'cdma', name: 'CDMA', subject: 'Computer Networks', href: '/lab/cdma', difficulty: 2 },
  { id: 'accsamp', name: 'Acceptance sampling', subject: 'Probability and Statistics', href: '/lab/accsamp', difficulty: 2 },
  { id: 'combust', name: 'Combustion and air–fuel ratio', subject: 'Thermodynamics', href: '/lab/combust', difficulty: 2 },
  { id: 'symcomp', name: 'Symmetrical components', subject: 'Basic Electrical Engineering', href: '/lab/symcomp', difficulty: 3 },
  { id: 'racecond', name: 'Race conditions', subject: 'Operating Systems', href: '/lab/racecond', difficulty: 2 },
  { id: 'svd', name: 'Singular value decomposition', subject: 'Linear Algebra', href: '/lab/svd', difficulty: 3 },
  { id: 'winfn', name: 'SQL window functions', subject: 'Database Management Systems', href: '/lab/winfn', difficulty: 2 },
  { id: 'pkgmetrics', name: 'Package metrics', subject: 'Software Engineering', href: '/lab/pkgmetrics', difficulty: 2 },
  { id: 'rvencode', name: 'RISC-V encoding', subject: 'Computer Organisation', href: '/lab/rvencode', difficulty: 2 },
  { id: 'cmosgate', name: 'CMOS complex gates', subject: 'Digital Logic', href: '/lab/cmosgate', difficulty: 2 },
  { id: 'nim', name: 'Nim and Grundy numbers', subject: 'Discrete Mathematics', href: '/lab/nim', difficulty: 2 },
  { id: 'superhet', name: 'Superheterodyne receiver', subject: 'Signals and Systems', href: '/lab/superhet', difficulty: 2 },
  { id: 'greibach', name: 'Greibach normal form', subject: 'Theory of Computation', href: '/lab/greibach', difficulty: 2 },
  { id: 'influence', name: 'Influence lines', subject: 'Mechanics of Solids', href: '/lab/influence', difficulty: 2 },
  { id: 'optimisers', name: 'Optimisers', subject: 'Machine Learning', href: '/lab/optimisers', difficulty: 2 },
  { id: 'cellular', name: 'Cellular frequency reuse', subject: 'Computer Networks', href: '/lab/cellular', difficulty: 2 },
  { id: 'weibull', name: 'Weibull life analysis', subject: 'Probability and Statistics', href: '/lab/weibull', difficulty: 2 },
  { id: 'jobseq', name: 'Job sequencing', subject: 'Algorithms', href: '/lab/jobseq', difficulty: 2 },
  { id: 'dispatch', name: 'Economic load dispatch', subject: 'Basic Electrical Engineering', href: '/lab/dispatch', difficulty: 2 },
  { id: 'followpos', name: 'Regular expression to DFA', subject: 'Theory of Computation', href: '/lab/followpos', difficulty: 3 },
  { id: 'datacube', name: 'ROLLUP and CUBE', subject: 'Database Management Systems', href: '/lab/datacube', difficulty: 2 },
  { id: 'metastab', name: 'Synchroniser MTBF', subject: 'Digital Electronics', href: '/lab/metastab', difficulty: 2 },
  { id: 'vectorproc', name: 'Vector convoys and chimes', subject: 'Computer Organisation', href: '/lab/vectorproc', difficulty: 3 },
  { id: 'noisefig', name: 'Noise figure of a chain', subject: 'Signals and Systems', href: '/lab/noisefig', difficulty: 2 },
  { id: 'ahp', name: 'Analytic hierarchy process', subject: 'Software Engineering', href: '/lab/ahp', difficulty: 2 },
  { id: 'vanderwaals', name: 'Van der Waals gas', subject: 'Thermodynamics', href: '/lab/vanderwaals', difficulty: 2 },
  { id: 'debruijn', name: 'De Bruijn sequences', subject: 'Discrete Mathematics', href: '/lab/debruijn', difficulty: 2 },
  { id: 'ssdgc', name: 'SSD write amplification', subject: 'Operating Systems', href: '/lab/ssdgc', difficulty: 2 },
  { id: 'wavestring', name: 'Wave equation on a string', subject: 'Engineering Mathematics', href: '/lab/wavestring', difficulty: 3 },
];

export interface PracticeQuestion {
  topic: PracticeTopic;
  seed: number;
  name: string;
  subject: string;
  href: string;
  difficulty: 1 | 2 | 3;
  /** The question; lines are shown one under another. */
  prompt: string[];
  /** What to type, e.g. "Average waiting time". */
  ask: string;
  kind: 'number' | 'text';
  /** The right answer as it is shown. */
  answer: string;
  /** For number answers. */
  value?: number;
  tolerance?: number;
  /** The method in one or two sentences, without the answer. */
  hint: string;
  working: string[];
}

type Rng = () => number;
const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
const r2 = (v: number) => String(Math.round(v * 100) / 100);

type Body = Pick<PracticeQuestion, 'prompt' | 'ask' | 'kind' | 'answer' | 'value' | 'tolerance' | 'hint' | 'working'>;

const BUILDERS: Record<PracticeTopic, (r: Rng) => Body> = {
  cpu(r) {
    const algorithm = pick<SchedAlgorithm>(r, ['fcfs', 'sjf', 'srtf', 'rr']);
    const procs: Proc[] = Array.from({ length: 4 }, (_, i) => ({ id: `P${i + 1}`, arrival: i === 0 ? 0 : int(r, 0, 5), burst: int(r, 2, 8), priority: 1 }));
    const res = schedule(procs, algorithm, 2);
    const info = SCHED_INFO[algorithm];
    return {
      prompt: [`Four processes are scheduled with ${info.name} (${info.short})${algorithm === 'rr' ? ', time quantum 2' : ''}.`, ...procs.map((p) => `${p.id}: arrival ${p.arrival}, burst ${p.burst}`)],
      ask: 'Average waiting time',
      kind: 'number',
      value: res.avgWaiting,
      tolerance: 0.011,
      answer: r2(res.avgWaiting),
      hint: `${info.rule} Draw the Gantt chart, then waiting time = completion − arrival − burst for each process.`,
      working: [`Gantt chart: ${res.slices.map((s) => `${s.id ?? 'idle'} ${s.start}–${s.end}`).join(', ')}.`, ...res.rows.map((x) => `${x.id}: completion ${x.completion}, turnaround ${x.turnaround}, waiting ${x.waiting}.`), `Average waiting time = ${res.rows.map((x) => x.waiting).join(' + ')} over 4 = ${r2(res.avgWaiting)}.`],
    };
  },
  page(r) {
    const algorithm = pick<PageAlgorithm>(r, ['fifo', 'lru', 'optimal']);
    const frames = pick(r, [3, 3, 4]);
    const refs = Array.from({ length: 12 }, () => int(r, 0, frames + 2));
    const res = pageReplacement(refs, frames, algorithm);
    return {
      prompt: [`Reference string: ${refs.join(' ')}`, `${frames} frames, all empty at the start, ${PAGE_INFO[algorithm].name} replacement.`],
      ask: 'Number of page faults',
      kind: 'number',
      value: res.faults,
      tolerance: 0,
      answer: String(res.faults),
      hint: `${PAGE_INFO[algorithm].rule} Filling an empty frame is also a fault.`,
      working: [...res.steps.map((s, i) => `${i + 1}. Page ${s.ref}: ${s.note}`), `${res.faults} faults and ${res.hits} hits.`],
    };
  },
  disk(r) {
    const algorithm = pick<DiskAlgorithm>(r, ['fcfs', 'sstf', 'scan', 'look', 'cscan']);
    const set = new Set<number>();
    const head = int(r, 20, 180);
    while (set.size < 7) {
      const v = int(r, 0, 199);
      if (v !== head) set.add(v);
    }
    const requests = [...set];
    const sweep = algorithm !== 'fcfs' && algorithm !== 'sstf';
    const res = diskSchedule(requests, head, 199, algorithm, true);
    return {
      prompt: [`A disk has cylinders 0 to 199. The head is at ${head}${sweep ? ' and is moving towards higher cylinder numbers' : ''}.`, `Requests, in arrival order: ${requests.join(', ')}`, `Algorithm: ${DISK_INFO[algorithm].name}.`],
      ask: 'Total head movement (cylinders)',
      kind: 'number',
      value: res.total,
      tolerance: 0,
      answer: String(res.total),
      hint: `${DISK_INFO[algorithm].rule} Add the distance of every move, including a jump back.`,
      working: [`Order of service: ${res.path.join(' → ')}.`, `Moves: ${res.moves.map((m) => m.distance).join(' + ')} = ${res.total} cylinders.`],
    };
  },
  subnet(r) {
    const prefix = int(r, 20, 29);
    const text = `${pick(r, [10, 172, 192])}.${int(r, 16, 31)}.${int(r, 1, 254)}.${int(r, 1, 254)}/${prefix}`;
    const info = subnetInfo(parseCidr(text).cidr!);
    const what = pick(r, ['network', 'broadcast', 'usable'] as const);
    const common = { prompt: [`A host has the address ${text}.`], hint: `A /${prefix} leaves ${32 - prefix} host bits. Set them all to 0 for the network address and all to 1 for the broadcast address; usable hosts = 2^(host bits) − 2.`, working: info.steps };
    if (what === 'usable') return { ...common, ask: 'Usable host addresses in its subnet', kind: 'number', value: info.usable, tolerance: 0, answer: String(info.usable) };
    return { ...common, ask: what === 'network' ? 'Network address of its subnet' : 'Broadcast address of its subnet', kind: 'text', answer: what === 'network' ? info.network : info.broadcast };
  },
  crc(r) {
    const gen = pick(r, ['1011', '1101', '10011', '1001']);
    const data = `1${Array.from({ length: int(r, 4, 6) }, () => int(r, 0, 1)).join('')}`;
    const res = crcEncode(data, gen);
    return {
      prompt: [`Data bits: ${data}`, `Generator: ${gen}`],
      ask: 'Transmitted codeword (data followed by the CRC)',
      kind: 'text',
      answer: res.codeword,
      hint: `Append ${gen.length - 1} zeros to the data, divide by the generator with XOR (modulo 2), and put the remainder in place of the zeros.`,
      working: res.summary,
    };
  },
  booth(r) {
    const n = pick(r, [4, 4, 5]);
    const hi = 2 ** (n - 1) - 1;
    let m = int(r, -hi, hi);
    let q = int(r, -hi, hi);
    if (m === 0) m = 3;
    if (q === 0) q = -3;
    const res = booth(m, q, n);
    return {
      prompt: [`Multiply ${fmtBeam(m)} × ${fmtBeam(q)} with Booth's algorithm, using ${n}-bit registers.`, `M = ${res.m}, Q = ${res.q}, A starts at ${'0'.repeat(n)} and Q₋₁ at 0.`],
      ask: `Contents of A and Q after the last cycle (${2 * n} bits)`,
      kind: 'text',
      answer: res.productBits,
      hint: 'In each cycle look at Q₀ and Q₋₁: 10 means A = A − M, 01 means A = A + M, 00 or 11 means no change. Then shift A, Q and Q₋₁ right, keeping the sign bit of A.',
      working: [...res.rows.map((row) => `${row[0] ? `Cycle ${row[0]}. ` : ''}${row[1]} → A = ${row[2]}, Q = ${row[3]}, Q₋₁ = ${row[4]}`), `AQ = ${res.productBits} = ${fmtBeam(res.product)}.`],
    };
  },
  cache_bits(r) {
    const block = 2 ** int(r, 2, 6);
    const cache = block * 2 ** int(r, 6, 12);
    const memory = Math.min(2 ** 32, cache * 2 ** int(r, 4, 12));
    const ways = pick(r, [1, 1, 2, 4]);
    const l = cacheLayout(memory, cache, block, ways).layout!;
    return {
      prompt: [`Main memory: ${showSize(memory)}. Cache: ${showSize(cache)}. Block size: ${showSize(block)}.`, `The cache is ${ways === 1 ? 'direct mapped' : `${ways}-way set associative`}.`],
      ask: 'Number of tag bits',
      kind: 'number',
      value: l.tagBits,
      tolerance: 0,
      answer: String(l.tagBits),
      hint: 'Address bits = log₂(memory). Offset bits = log₂(block size). Index bits = log₂(number of sets), where sets = lines ÷ ways. The tag is what is left.',
      working: l.steps,
    };
  },
  cache_misses(r) {
    const lines = pick(r, [4, 8]);
    const ways = pick(r, [1, 1, 2]);
    const pool = Array.from({ length: 5 }, () => int(r, 0, 4 * lines - 1));
    const refs = Array.from({ length: 9 }, () => pick(r, pool));
    const l = cacheLayout(64, lines, 1, ways).layout!;
    const res = simulateCache(l, refs, 'block', 'LRU');
    return {
      prompt: [`A cache has ${lines} one-word blocks and is ${ways === 1 ? 'direct mapped' : '2-way set associative with LRU replacement'}. It starts empty.`, `Block addresses referenced: ${refs.join(', ')}`],
      ask: 'Number of misses',
      kind: 'number',
      value: res.misses,
      tolerance: 0,
      answer: String(res.misses),
      hint: `${ways === 1 ? `Line = block address mod ${lines}` : `Set = block address mod ${l.sets}`}. A reference hits only if that ${ways === 1 ? 'line' : 'set'} already holds the same block.`,
      working: [...res.rows.map((x) => `${x[0]}. Block ${x[2]} → ${ways === 1 ? 'line' : 'set'} ${x[3]}: ${x[5]}${x[6] ? ` (${x[6]})` : ''}`), `${res.hits} hits and ${res.misses} misses.`],
    };
  },
  twos(r) {
    const v = -int(r, 3, 120);
    const bits = (256 + v).toString(2).padStart(8, '0');
    const plain = (-v).toString(2).padStart(8, '0');
    const flipped = [...plain].map((b) => (b === '0' ? '1' : '0')).join('');
    return {
      prompt: [`Write ${fmtBeam(v)} in 8-bit two's complement.`],
      ask: '8 bits',
      kind: 'text',
      answer: bits,
      hint: 'Write the positive number in 8 bits, flip every bit, then add 1.',
      working: [`+${-v} in 8 bits is ${plain}.`, `Flip every bit: ${flipped}.`, `Add 1: ${bits}.`],
    };
  },
  base(r) {
    const v = int(r, 40, 4000);
    const way = pick(r, ['dec-hex', 'dec-bin', 'hex-dec', 'bin-hex', 'oct-dec'] as const);
    const hex = v.toString(16).toUpperCase();
    if (way === 'dec-hex') return { prompt: [`Convert decimal ${v} to hexadecimal.`], ask: 'Hexadecimal', kind: 'text', answer: hex, hint: 'Divide by 16 again and again; the remainders read from last to first are the digits (10 to 15 are A to F).', working: [`${v} = ${[...hex].map((d, i) => `${parseInt(d, 16)} × 16^${hex.length - 1 - i}`).join(' + ')}.`, `So ${v} = ${hex} in hexadecimal.`] };
    if (way === 'hex-dec') return { prompt: [`Convert hexadecimal ${hex} to decimal.`], ask: 'Decimal', kind: 'number', value: v, tolerance: 0, answer: String(v), hint: 'Multiply each digit by its power of 16 (A = 10 … F = 15) and add.', working: [`${hex} = ${[...hex].map((d, i) => `${parseInt(d, 16)} × ${16 ** (hex.length - 1 - i)}`).join(' + ')} = ${v}.`] };
    const small = (v % 255) + 1;
    const bin = small.toString(2);
    if (way === 'dec-bin') return { prompt: [`Convert decimal ${small} to binary.`], ask: 'Binary', kind: 'text', answer: bin, hint: 'Divide by 2 again and again; the remainders read from last to first are the bits.', working: [`${small} = ${[...bin].map((b, i) => (b === '1' ? String(2 ** (bin.length - 1 - i)) : '')).filter(Boolean).join(' + ')}.`, `So ${small} = ${bin} in binary.`] };
    if (way === 'bin-hex') {
      const padded = bin.padStart(8, '0');
      const h = small.toString(16).toUpperCase();
      return { prompt: [`Convert binary ${bin} to hexadecimal.`], ask: 'Hexadecimal', kind: 'text', answer: h, hint: 'Group the bits in fours from the right; each group is one hexadecimal digit.', working: [`Groups of four from the right: ${padded.slice(0, 4)} ${padded.slice(4)}.`, `${padded.slice(0, 4)} = ${parseInt(padded.slice(0, 4), 2).toString(16).toUpperCase()}, ${padded.slice(4)} = ${parseInt(padded.slice(4), 2).toString(16).toUpperCase()}, so the answer is ${h}.`] };
    }
    const oct = v.toString(8);
    return { prompt: [`Convert octal ${oct} to decimal.`], ask: 'Decimal', kind: 'number', value: v, tolerance: 0, answer: String(v), hint: 'Multiply each digit by its power of 8 and add.', working: [`${oct} = ${[...oct].map((d, i) => `${d} × ${8 ** (oct.length - 1 - i)}`).join(' + ')} = ${v}.`] };
  },
  postfix(r) {
    const shape = pick(r, ['a+b*c-d', '(a+b)*(c-d)', 'a*(b+c)/d', 'a+b*(c^d-e)', '(a+b*c)/(d-e)', 'a^b^c+d', 'a-b-c*d', '(a+b)*c-d/e', 'a/b*c+d', 'a*b+c*(d-e)']);
    // Different letters each time, so the shape cannot be recognised from memory.
    const start = int(r, 0, 20);
    const expr = shape.replace(/[a-e]/g, (ch) => String.fromCharCode(65 + start + ch.charCodeAt(0) - 97));
    const res = infixToPostfix(infixTokens(expr).tokens!);
    return {
      prompt: [`Convert to postfix: ${expr.replace(/([+\-*/^])/g, ' $1 ')}`],
      ask: 'Postfix expression',
      kind: 'text',
      answer: res.postfix.join(' '),
      hint: 'Operands go straight to the output. An operator first pops operators of higher precedence (and equal precedence, unless it is ^, which groups from the right). A closing bracket pops down to its opening bracket.',
      working: [...res.rows.map((x, i) => `${i + 1}. ${x.symbol}: ${x.action}`), `Postfix: ${res.postfix.join(' ')}`],
    };
  },
  binomial(r) {
    const n = int(r, 4, 8);
    const k = int(r, 0, Math.min(n, 4));
    const p = pick(r, [0.1, 0.2, 0.25, 0.3, 0.4, 0.5]);
    const c = Number(choose(n, k));
    const value = c * p ** k * (1 - p) ** (n - k);
    const answer = String(Math.round(value * 10000) / 10000);
    return {
      prompt: [`Each item is defective with probability ${p}, independently of the others. ${n} items are picked.`, `Find the probability that exactly ${k} ${k === 1 ? 'is' : 'are'} defective.`],
      ask: 'Probability, to 4 decimal places',
      kind: 'number',
      value,
      tolerance: 0.00051,
      answer,
      hint: 'P(X = k) = C(n, k) × p^k × (1 − p)^(n − k).',
      working: [`n = ${n}, k = ${k}, p = ${p}, 1 − p = ${r2(1 - p)}.`, `C(${n}, ${k}) = ${c}.`, `P(X = ${k}) = ${c} × ${p}^${k} × ${r2(1 - p)}^${n - k} = ${answer}.`],
    };
  },
  beam(r) {
    const length = pick(r, [4, 5, 6, 8, 10]);
    const p = int(r, 2, 12) * 5;
    const x = int(r, 1, length - 1);
    const w = pick(r, [0, 0, 2, 4, 5]);
    const loads = [{ type: 'point' as const, p, x }, ...(w ? [{ type: 'dist' as const, w1: w, w2: w, from: 0, to: length }] : [])];
    const res = analyseBeam({ length, kind: 'simple', a: 0, b: length, loads });
    const moment = r() < 0.5;
    const prompt = [`A simply supported beam is ${length} m long, with support A at the left end and support B at the right end.`, `It carries a point load of ${p} kN at ${x} m from A${w ? ` and a uniform load of ${w} kN/m over the whole span` : ''}.`];
    if (moment) {
      const m = res.maxSagging!;
      return { prompt, ask: 'Largest bending moment (kN·m)', kind: 'number', value: m.value, tolerance: 0.051, answer: fmtBeam(m.value), hint: 'Find the reactions first. The bending moment is largest where the shear force passes through zero; take moments of everything to the left of that section.', working: [...res.steps, `The shear force passes through zero at x = ${fmtBeam(m.x)} m.`, `Bending moment there = ${fmtBeam(m.value)} kN·m.`] };
    }
    const rb = res.reactions[1]!.value;
    return { prompt, ask: 'Reaction at B (kN)', kind: 'number', value: rb, tolerance: 0.011, answer: fmtBeam(rb), hint: 'Take moments about A: R_B × span = the sum of each load × its distance from A. A uniform load acts at its middle.', working: res.steps };
  },
  fit(r) {
    const algorithm = pick<FitAlgorithm>(r, ['first', 'best', 'worst']);
    const holes = Array.from({ length: 5 }, () => int(r, 2, 12) * 50);
    const procs = Array.from({ length: 3 }, () => int(r, 3, 18) * 25);
    const res = allocate(holes, procs, algorithm);
    const last = res.placements[2]!;
    return {
      prompt: [`Free holes, in memory order: ${holes.map((h) => `${h}K`).join(', ')} (hole 1 is the first).`, `Processes arrive in this order: ${procs.map((p, i) => `P${i + 1} = ${p}K`).join(', ')}. A hole shrinks when a process is placed in it.`, `Algorithm: ${FIT_INFO[algorithm].name}.`],
      ask: 'Hole number that P3 is placed in (0 if it has to wait)',
      kind: 'number',
      value: last.hole ?? 0,
      tolerance: 0,
      answer: String(last.hole ?? 0),
      hint: `${FIT_INFO[algorithm].rule} Update the hole sizes after each placement before placing the next process.`,
      working: [...res.placements.map((p) => `${p.process} (${p.size}K): ${p.hole === null ? p.note : `hole ${p.hole}, which had ${p.before}K. ${p.note}`}`), `Holes at the end: ${res.free.map((f) => `${f}K`).join(', ')}.`],
    };
  },
  translate(r) {
    const pageSize = pick(r, [256, 512, 1024, 2048]);
    const frames = [...Array(16).keys()].sort(() => r() - 0.5).slice(0, 6);
    const page = int(r, 0, 5);
    const address = page * pageSize + int(r, 1, pageSize - 1);
    const res = translate(address, pageSize, frames);
    return {
      prompt: [`Page size: ${pageSize} bytes.`, `Page table (page → frame): ${frames.map((f, i) => `${i} → ${f}`).join(', ')}.`, `Logical address: ${address}.`],
      ask: 'Physical address (decimal)',
      kind: 'number',
      value: res.physical!,
      tolerance: 0,
      answer: String(res.physical),
      hint: 'Page number = address ÷ page size (whole part) and offset = the remainder. Look up the frame, then physical address = frame × page size + offset.',
      working: res.steps,
    };
  },
  eat(r) {
    const hit = pick(r, [80, 85, 90, 95, 98]);
    const tlb = pick(r, [5, 10, 20]);
    const mem = pick(r, [50, 100, 150, 200]);
    const res = effectiveAccessTime(hit / 100, tlb, mem);
    return {
      prompt: [`A paging system with a single-level page table has a TLB that is searched in ${tlb} ns, and one memory access takes ${mem} ns.`, `${hit}% of references are found in the TLB.`],
      ask: 'Effective access time (ns)',
      kind: 'number',
      value: res.eat!,
      tolerance: 0.051,
      answer: String(Math.round(res.eat! * 100) / 100),
      hint: 'A hit costs the TLB search plus one memory access. A miss costs the TLB search plus two memory accesses (page table, then the data). Weight the two by the hit ratio.',
      working: res.steps!,
    };
  },
  routh(r) {
    // Coefficients chosen so that neither special case appears: the plain array is the exercise.
    let coeffs: number[] = [];
    let out = routh([1, 1]);
    for (let tries = 0; tries < 40; tries++) {
      coeffs = [1, ...Array.from({ length: pick(r, [3, 4, 4]) }, () => int(r, 1, 9))];
      out = routh(coeffs);
      if (!out.auxiliary && !out.rows.some((row) => row.note)) break;
    }
    return {
      prompt: ['The characteristic equation of a system is', `${showPoly(coeffs)} = 0`],
      ask: 'Number of roots in the right half of the s-plane',
      kind: 'number',
      value: out.signChanges,
      tolerance: 0,
      answer: String(out.signChanges),
      hint: 'Build the Routh array: the first two rows are alternate coefficients, and each later element is (b₁ × a₂ − a₁ × b₂) ÷ b₁. Count the sign changes down the first column.',
      working: [...out.rows.map((row) => `Row for power ${row.power}: ${row.cells.join(', ')}`), `First column: ${out.rows.map((row) => row.cells[0]).join(', ')}.`, out.message],
    };
  },
  hash(r) {
    const m = pick(r, [7, 10, 11, 13]);
    let method = pick<HashMethod>(r, ['linear', 'linear', 'quadratic', 'double']);
    const keys: number[] = [];
    while (keys.length < 5) {
      const k = int(r, 10, 99);
      if (!keys.includes(k)) keys.push(k);
    }
    // The last key always starts with a collision, so there is something to work out.
    const clash = keys[int(r, 0, 3)]!;
    keys[4] = clash + m * int(r, 1, 4);
    if (hashInsert(keys, m, method).failed.length) method = 'linear';
    const out = hashInsert(keys, m, method);
    const last = out.steps[4]!;
    return {
      prompt: [`A hash table has ${m} slots, numbered 0 to ${m - 1}, with h(k) = k mod ${m}. Collisions are resolved by ${HASH_INFO[method].name.toLowerCase()}${method === 'double' ? `, h₂(k) = ${out.r} − (k mod ${out.r})` : ''}.`, `These keys are inserted in order: ${keys.join(', ')}.`],
      ask: `Slot where ${keys[4]} is stored`,
      kind: 'number',
      value: last.slot!,
      tolerance: 0,
      answer: String(last.slot),
      hint: HASH_INFO[method].rule,
      working: out.steps.map((s, i) => `${i + 1}. ${s.note}`),
    };
  },
  heap(r) {
    const kind = pick(r, ['max', 'max', 'min'] as const);
    const values: number[] = [];
    const n = pick(r, [6, 7]);
    while (values.length < n) {
      const v = int(r, 1, 60);
      if (!values.includes(v)) values.push(v);
    }
    const out = buildHeap(values, kind);
    return {
      prompt: [`Build a ${kind}-heap from this array with the bottom-up (heapify) method: ${values.join(', ')}.`],
      ask: `The ${n} values of the heap array, separated by spaces`,
      kind: 'text',
      answer: out.heap.join(' '),
      hint: `Start at the last parent, index ⌊n/2⌋ − 1 = ${Math.floor(n / 2) - 1}, and go back to index 0. At each one, swap it with its ${kind === 'max' ? 'larger' : 'smaller'} child while that child is ${kind === 'max' ? 'larger' : 'smaller'}, following it down.`,
      working: [...out.steps.slice(1).map((s, i) => `${i + 1}. ${s.text} → ${s.array.join(', ')}`), `Heap: ${out.heap.join(', ')}`],
    };
  },
  avl(r) {
    // Keep drawing until the insertions need at least one rotation.
    let values: number[] = [];
    let out = avlInsert(values);
    do {
      values = [];
      const n = pick(r, [5, 6]);
      while (values.length < n) {
        const v = int(r, 1, 60);
        if (!values.includes(v)) values.push(v);
      }
      out = avlInsert(values);
    } while (!out.cases.length);
    return {
      prompt: [`These values are inserted, in order, into an empty AVL tree: ${values.join(', ')}.`, 'Write the final tree level by level (root first, each level from left to right).'],
      ask: `The ${values.length} values in level order, separated by spaces`,
      kind: 'text',
      answer: levelOrder(out.root).join(' '),
      hint: `After each insertion, walk back up to the root and find the first node whose balance factor is +2 or −2. ${(['LL', 'RR', 'LR', 'RL'] as const).map((k) => `${k}: ${AVL_CASES[k].fix}`).join('. ')}.`,
      working: [...out.frames.slice(1).map((f, i) => `${i + 1}. ${f.note}`), `Level order: ${levelOrder(out.root).join(', ')}`],
    };
  },
  lcs(r) {
    const word = (n: number) => Array.from({ length: n }, () => pick(r, ['A', 'B', 'C', 'D'])).join('');
    const a = word(int(r, 5, 6));
    const b = word(int(r, 4, 6));
    const out = lcs(a, b);
    const t = out.table.map((row) => row.map((c) => c.v).join(' '));
    return {
      prompt: [`X = ${a} and Y = ${b}.`, 'Find the length of their longest common subsequence.'],
      ask: 'Length of the LCS',
      kind: 'number',
      value: out.length,
      tolerance: 0,
      answer: String(out.length),
      hint: 'Fill a table with one row per letter of X and one column per letter of Y. If the letters match, the cell is the diagonal cell + 1; otherwise it is the larger of the cell above and the cell to the left.',
      working: [`Table rows (first row and column are zeros), for X down the side and Y across the top:`, ...t.map((row, i) => `${i === 0 ? '∅' : a[i - 1]}: ${row}`), `Bottom-right cell: ${out.length}${out.length ? `. One LCS is ${out.lcs}.` : '.'}`],
    };
  },
  knapsack(r) {
    const n = 4;
    const weights = Array.from({ length: n }, () => int(r, 1, 6));
    const values = Array.from({ length: n }, () => int(r, 2, 15));
    const capacity = int(r, 6, 10);
    const out = knapsack(weights, values, capacity);
    return {
      prompt: [`A knapsack holds a weight of ${capacity}. Each item is taken whole or not at all (0/1 knapsack).`, ...weights.map((w, i) => `Item ${i + 1}: weight ${w}, value ${values[i]}`)],
      ask: 'Largest total value',
      kind: 'number',
      value: out.best,
      tolerance: 0,
      answer: String(out.best),
      hint: 'Build a table with one row per item and one column per capacity. Each cell is the larger of: the cell above (leave the item), and the item value + the cell above at (capacity − item weight), if the item fits.',
      working: [...out.table.map((row, i) => `Row ${i}: ${row.map((c) => c.v).join(' ')}`), ...out.steps, out.taken.length ? `Take item${out.taken.length === 1 ? '' : 's'} ${out.taken.join(', ')}: weight ${out.weight}, value ${out.best}.` : 'Nothing fits: value 0.'],
    };
  },
  edit(r) {
    const pairs = [['kitten', 'sitting'], ['sunday', 'saturday'], ['flaw', 'lawn'], ['horse', 'ros'], ['cat', 'cut'], ['table', 'bleat'], ['spark', 'park'], ['night', 'thing'], ['stack', 'attack'], ['graph', 'giraffe'], ['heap', 'help'], ['queue', 'quiet'], ['array', 'tray'], ['loop', 'pool'], ['merge', 'emerge'], ['binary', 'brainy']] as const;
    const [x, y] = pick(r, pairs);
    const [a, b] = r() < 0.5 ? [x, y] : [y, x];
    const out = editDistance(a, b);
    return {
      prompt: [`Find the edit distance from "${a}" to "${b}".`, 'Insert, delete and replace each cost 1.'],
      ask: 'Edit distance',
      kind: 'number',
      value: out.distance,
      tolerance: 0,
      answer: String(out.distance),
      hint: 'Fill a table whose first row and column count 0, 1, 2, … If the letters match, copy the diagonal cell; otherwise take 1 + the smallest of the diagonal, above and left cells.',
      working: [...out.table.map((row, i) => `${i === 0 ? '∅' : a[i - 1]}: ${row.map((c) => c.v).join(' ')}`), ...out.ops.filter((o) => !o.startsWith('Keep')), `Distance: ${out.distance}`],
    };
  },
  mcm(r) {
    const n = pick(r, [3, 4]);
    const dims = Array.from({ length: n + 1 }, () => pick(r, [2, 3, 4, 5, 6, 10]));
    const out = matrixChain(dims);
    return {
      prompt: [`Matrices ${Array.from({ length: n }, (_, i) => `A${i + 1} (${dims[i]} × ${dims[i + 1]})`).join(', ')} are to be multiplied in the cheapest order.`],
      ask: 'Fewest scalar multiplications',
      kind: 'number',
      value: out.best,
      tolerance: 0,
      answer: String(out.best),
      hint: 'Multiplying a p × q matrix by a q × r matrix costs p × q × r. For each chain from i to j, try every split k: m[i, j] = m[i, k] + m[k+1, j] + pᵢ₋₁ × pₖ × pⱼ, and keep the smallest. Do the short chains first.',
      working: [...out.steps, `Best order: ${out.order}, ${out.best} multiplications.`],
    };
  },
  mst(r) {
    const ids = ['A', 'B', 'C', 'D', 'E'];
    // A path through every node keeps the graph connected; three or four chords make the choice real.
    const pairs: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4]];
    const chords: [number, number][] = [[0, 2], [0, 3], [0, 4], [1, 3], [1, 4], [2, 4]];
    const extra = int(r, 3, 4);
    while (pairs.length < 4 + extra) pairs.push(chords.splice(int(r, 0, chords.length - 1), 1)[0]!);
    const pool = Array.from({ length: 14 }, (_, i) => i + 1);
    const text = pairs.map(([a, b]) => `${ids[a]}-${ids[b]} ${pool.splice(int(r, 0, pool.length - 1), 1)[0]}`).join(', ');
    const out = kruskal(parseGraph(text).graph!);
    return {
      prompt: ['An undirected graph has these edges and weights:', text.replace(/-/g, '–'), 'Find the total weight of its minimum spanning tree.'],
      ask: 'Total weight',
      kind: 'number',
      value: out.total,
      tolerance: 0,
      answer: String(out.total),
      hint: 'Kruskal: sort the edges by weight and take each one unless it closes a cycle, until you have 4 edges for the 5 nodes. Prim from any node gives the same total.',
      working: out.frames.map((f, i) => `${i + 1}. ${f.note}`),
    };
  },
  saw(r) {
    const bits = pick(r, [1000, 2000, 4000, 8000]);
    const rate = pick(r, [50e3, 100e3, 500e3, 1e6, 2e6]);
    const km = pick(r, [100, 200, 500, 1000, 2000, 3000, 6000]);
    const link = analyseLink({ bits, rate, distance: km * 1000, speed: 2e8 });
    const what = pick(r, ['saw', 'saw', 'window'] as const);
    const base = [`Frames of ${bits} bits are sent at ${fmtRate(rate)} over a ${km} km link. The signal travels at 2 × 10⁸ m/s.`, 'Acknowledgements are negligibly short and no frames are lost.'];
    if (what === 'window') {
      return {
        prompt: [...base, 'A sliding window protocol is used.'],
        ask: 'Smallest window size (frames) that keeps the sender busy all the time',
        kind: 'number',
        value: link.fullWindow,
        tolerance: 0,
        answer: String(link.fullWindow),
        hint: 'Find Tt = frame size ÷ bit rate and Tp = distance ÷ speed, then a = Tp ÷ Tt. The sender must keep sending for Tt + 2·Tp, which is 1 + 2a frames. Round up.',
        working: [...link.steps, `Window = ⌈1 + 2a⌉ = ⌈${Number((1 + 2 * link.a).toPrecision(4))}⌉ = ${link.fullWindow}.`],
      };
    }
    const out = analyseArq(link, rate, 'saw', 1);
    const value = Math.round(out.efficiency * 10000) / 100;
    return {
      prompt: [...base, 'Stop-and-wait ARQ is used.'],
      ask: 'Efficiency (link utilisation) in %',
      kind: 'number',
      value,
      tolerance: 0.06,
      answer: `${value}%`,
      hint: 'Find Tt = frame size ÷ bit rate and Tp = distance ÷ speed. Efficiency = Tt ÷ (Tt + 2·Tp) = 1 ÷ (1 + 2a), where a = Tp ÷ Tt.',
      working: [...link.steps, ...out.steps.slice(0, 2)],
    };
  },
  gaswork(r) {
    const process = pick(r, ['isothermal', 'isobaric', 'adiabatic', 'polytropic'] as const);
    const mass = pick(r, [0.5, 1, 2, 3]);
    const p1 = pick(r, [100, 150, 200, 300]);
    const t1 = pick(r, [300, 320, 350, 400]);
    const x: ProcessInput = process === 'isobaric' ? { gas: GASES.air, mass, p1, t1, process, n: 1.3, end: 'T', value: t1 + pick(r, [100, 150, 200, 300]) } : { gas: GASES.air, mass, p1, t1, process, n: pick(r, [1.2, 1.25, 1.3]), end: 'P', value: p1 * pick(r, [2, 3, 4, 5]) };
    const out = analyseProcess(x);
    const value = Math.round(out.work * 100) / 100;
    return {
      prompt: [
        `${mass} kg of air (R = 0.287 kJ/kg·K, cv = 0.718 kJ/kg·K) is at ${p1} kPa and ${t1} K.`,
        process === 'isobaric' ? `It is heated at constant pressure to ${x.value} K.` : `It is compressed to ${x.value} kPa in ${process === 'isothermal' ? 'an isothermal' : process === 'adiabatic' ? 'a reversible adiabatic' : `a polytropic (n = ${x.n})`} process.`,
        'Find the work done by the gas. Give a negative answer if work is done on the gas.',
      ],
      ask: 'Work done by the gas (kJ)',
      kind: 'number',
      value,
      tolerance: Math.max(0.5, Math.abs(value) * 0.01),
      answer: `${sig4(value)} kJ`,
      hint: `${PROCESS_INFO[process].name}: ${PROCESS_INFO[process].law}. ${process === 'isothermal' ? 'W = mRT ln(V₂/V₁) = mRT ln(P₁/P₂).' : process === 'isobaric' ? 'W = P(V₂ − V₁) = mR(T₂ − T₁).' : 'W = (P₁V₁ − P₂V₂) ÷ (n − 1) = mR(T₁ − T₂) ÷ (n − 1), with γ in place of n for the adiabatic process.'}`,
      working: out.steps,
    };
  },
  cycle(r) {
    const kind = pick(r, ['carnot', 'otto', 'diesel'] as const);
    const th = pick(r, [600, 700, 800, 900, 1000, 1200]);
    const tl = pick(r, [280, 300, 320, 350]);
    const ratio = kind === 'diesel' ? pick(r, [14, 16, 18, 20]) : pick(r, [6, 7, 8, 9, 10]);
    const rc = pick(r, [1.5, 2, 2.5, 3]);
    const out = kind === 'carnot' ? carnot(th, tl) : kind === 'otto' ? otto(ratio, 1.4) : diesel(ratio, rc, 1.4);
    if ('error' in out) throw new Error(out.error);
    const value = Math.round(out.efficiency * 10000) / 100;
    return {
      prompt: [kind === 'carnot' ? `A Carnot engine works between a source at ${th} K and a sink at ${tl} K.` : kind === 'otto' ? `An air-standard Otto cycle has a compression ratio of ${ratio}. Take γ = 1.4.` : `An air-standard Diesel cycle has a compression ratio of ${ratio} and a cut-off ratio of ${rc}. Take γ = 1.4.`, 'Find its thermal efficiency.'],
      ask: 'Efficiency in %',
      kind: 'number',
      value,
      tolerance: 0.15,
      answer: `${value}%`,
      hint: kind === 'carnot' ? 'η = 1 − T_L ÷ T_H, with both temperatures in kelvin.' : kind === 'otto' ? 'η = 1 − 1 ÷ r^(γ − 1).' : 'η = 1 − (1 ÷ r^(γ − 1)) × (r_c^γ − 1) ÷ (γ(r_c − 1)).',
      working: out.steps,
    };
  },
  reynolds(r) {
    const fluid = FLUIDS[pick(r, ['water', 'oil', 'oil', 'kerosene'] as const)];
    const dmm = pick(r, [20, 25, 40, 50, 80, 100]);
    const v = pick(r, [0.5, 0.8, 1, 1.5, 2, 2.5]);
    const length = pick(r, [20, 50, 100, 200]);
    const out = pipeFlow({ rho: fluid.rho, mu: fluid.mu, d: dmm / 1000, length, v });
    const base = `${fluid.name} (ρ = ${fluid.rho} kg/m³, μ = ${fluid.mu} Pa·s) flows at ${v} m/s through a pipe of diameter ${dmm} mm.`;
    if (out.regime === 'laminar') {
      const value = Number(out.hf.toPrecision(4));
      return {
        prompt: [base, `The pipe is ${length} m long. Take g = 9.81 m/s².`],
        ask: 'Head loss due to friction (m of the fluid)',
        kind: 'number',
        value,
        tolerance: Math.abs(value) * 0.01 + 0.005,
        answer: `${f4(value)} m`,
        hint: 'Find Re = ρVD ÷ μ. If it is below 2000 the flow is laminar and f = 64 ÷ Re. Then h_f = f L V² ÷ (2 g D).',
        working: out.steps.slice(1, 4),
      };
    }
    const value = Math.round(out.re);
    return {
      prompt: [base],
      ask: 'Reynolds number',
      kind: 'number',
      value,
      tolerance: value * 0.005 + 0.5,
      answer: String(value),
      hint: 'Re = ρVD ÷ μ, with the diameter in metres.',
      working: [out.steps[1]!, 'Below about 2000 pipe flow is laminar; above about 4000 it is turbulent.'],
    };
  },
  bernoulli(r) {
    const d1 = pick(r, [150, 200, 250, 300]);
    const d2 = pick(r, [75, 100, 125]);
    const q = pick(r, [20, 30, 40, 50]);
    const p1 = pick(r, [150, 200, 250, 300]);
    const dz = pick(r, [0, 0, 2, 3, -2]);
    const out = bernoulli({ rho: 1000, d1: d1 / 1000, d2: d2 / 1000, q: q / 1000, p1: p1 * 1000, z1: 0, z2: dz });
    const value = Number((out.p2 / 1000).toPrecision(4));
    return {
      prompt: [`Water (ρ = 1000 kg/m³) flows at ${q} L/s through a pipe that narrows from ${d1} mm at section 1 to ${d2} mm at section 2.`, `The pressure at section 1 is ${p1} kPa. Section 2 is ${dz === 0 ? 'at the same height' : `${Math.abs(dz)} m ${dz > 0 ? 'higher' : 'lower'}`}. Ignore friction; g = 9.81 m/s².`],
      ask: 'Pressure at section 2 (kPa)',
      kind: 'number',
      value,
      tolerance: Math.abs(value) * 0.01 + 0.3,
      answer: `${f4(value)} kPa`,
      hint: 'Continuity gives both velocities: V = Q ÷ (πD²/4). Then P₂ = P₁ + ½ρ(V₁² − V₂²) + ρg(z₁ − z₂), in pascals.',
      working: out.steps.slice(0, 3),
    };
  },
  huffman(r) {
    const n = pick(r, [5, 5, 6]);
    const symbols = Array.from({ length: n }, (_, i) => ({ symbol: String.fromCharCode(65 + i), weight: int(r, 2, 40) }));
    const out = huffman(symbols);
    return {
      prompt: ['A file uses these characters, with the number of times each appears:', symbols.map((s) => `${s.symbol}: ${s.weight}`).join(', '), 'It is compressed with a Huffman code.'],
      ask: 'Total number of bits in the compressed file',
      kind: 'number',
      value: out.cost,
      tolerance: 0,
      answer: String(out.cost),
      hint: 'Join the two smallest frequencies into one node, again and again, until one tree is left. The length of a code is the depth of its leaf. Total = sum of frequency × length; it also equals the sum of the weights of all the joined nodes.',
      working: [...out.steps.map((s, i) => `${i + 1}. ${s}`), `Code lengths: ${out.codes.map((c) => `${c.symbol} ${c.bits}`).join(', ')}.`, `Total = ${out.codes.map((c) => `${c.weight}×${c.bits}`).join(' + ')} = ${out.cost} bits.`],
    };
  },
  floyd(r) {
    const ids = ['A', 'B', 'C', 'D'];
    // A ring keeps every node reachable; extra edges make the shortest route a real choice.
    for (;;) {
      const parts = ids.map((id, i) => `${id}->${ids[(i + 1) % 4]} ${int(r, 1, 9)}`);
      for (const [a, b] of [[0, 2], [1, 3], [2, 0], [3, 1], [1, 0], [3, 2]] as const) if (r() < 0.5) parts.push(`${ids[a]}->${ids[b]} ${int(r, 2, 15)}`);
      const g = parseDirected(parts.join(', ')).graph!;
      const out = floydWarshall(g);
      const from = int(r, 0, 3);
      const to = (from + int(r, 2, 3)) % 4;
      const path = floydPath(out, ids[from]!, ids[to]!)!;
      if (path.length < 3) continue;
      const value = out.dist[from]![to]!;
      return {
        prompt: ['A directed graph has these edges and weights:', parts.join(', ').replace(/->/g, ' → '), `Find the length of the shortest path from ${ids[from]} to ${ids[to]}.`],
        ask: 'Shortest distance',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: 'Start from the matrix of direct edges. Allow A as a stop on the way, then B, then C, then D: each time, D[i][j] becomes D[i][k] + D[k][j] if that is smaller.',
        working: [...out.stages.slice(1).flatMap((s) => (s.updates.length ? s.updates.map((u) => `Through ${s.via}: ${u}`) : [`Through ${s.via}: nothing gets shorter.`])), `Shortest path: ${path.join(' → ')}, length ${value}.`],
      };
    }
  },
  capacity(r) {
    const kind = pick(r, ['shannon', 'shannon', 'nyquist', 'pcm'] as const);
    const b = pick(r, [3000, 4000, 10000, 20000, 1e6]);
    const levels = pick(r, [2, 4, 8, 16, 64, 256]);
    const snr = pick(r, [7, 15, 31, 63, 127, 255, 1023]);
    const db = pick(r, [10, 20, 30, 40]);
    const useDb = r() < 0.4;
    const out = kind === 'shannon' ? shannon(b, useDb ? db : snr, useDb) : kind === 'nyquist' ? nyquist(b, levels) : pcm(b, levels);
    if ('error' in out) throw new Error(out.error);
    const value = Number((out.rate / 1000).toPrecision(4));
    return {
      prompt: [
        kind === 'shannon' ? `A channel has a bandwidth of ${fmtHz(b)} and a signal-to-noise ratio of ${useDb ? `${db} dB` : snr}.` : kind === 'nyquist' ? `A noiseless channel has a bandwidth of ${fmtHz(b)} and the signal uses ${levels} levels.` : `A signal whose highest frequency is ${fmtHz(b)} is sampled at the Nyquist rate and each sample is quantised into ${levels} levels (PCM).`,
        kind === 'shannon' ? 'Find its capacity.' : kind === 'nyquist' ? 'Find the maximum bit rate.' : 'Find the bit rate.',
      ],
      ask: kind === 'shannon' ? 'Capacity in kbps' : 'Bit rate in kbps',
      kind: 'number',
      value,
      tolerance: value * 0.01 + 0.005,
      answer: `${value} kbps`,
      hint: kind === 'shannon' ? 'Shannon: C = B log₂(1 + S/N). Turn decibels into a ratio first: S/N = 10^(dB ÷ 10).' : kind === 'nyquist' ? 'Nyquist: bit rate = 2 × B × log₂ L.' : 'Sample at 2 × f_max, use log₂ L bits per sample, and multiply.',
      working: out.steps,
    };
  },
  rsa(r) {
    const kind = pick(r, ['d', 'd', 'cipher', 'dh'] as const);
    if (kind === 'dh') {
      const [p, g] = pick(r, [[23, 5], [11, 2], [13, 2], [17, 3], [19, 2], [29, 2]] as const);
      const a = int(r, 2, p - 2);
      const b = int(r, 2, p - 2);
      const out = diffieHellman(p, g, a, b);
      if ('error' in out) throw new Error(out.error);
      return {
        prompt: [`Alice and Bob use Diffie–Hellman with the prime p = ${p} and g = ${g}.`, `Alice's private number is ${a} and Bob's is ${b}.`],
        ask: 'The shared secret key',
        kind: 'number',
        value: out.shared,
        tolerance: 0,
        answer: String(out.shared),
        hint: 'Alice sends A = g^a mod p and Bob sends B = g^b mod p. The key is B^a mod p, which equals A^b mod p.',
        working: out.steps,
      };
    }
    const primes = [3, 5, 7, 11, 13, 17, 19, 23];
    for (;;) {
      const p = pick(r, primes);
      const q = pick(r, primes);
      if (p === q || p * q < 30) continue;
      const phi = (p - 1) * (q - 1);
      const e = pick(r, [3, 5, 7, 11, 13, 17]);
      if (e >= phi || gcd(e, phi) !== 1) continue;
      const m = int(r, 2, Math.min(p * q - 2, 30));
      const out = rsa(p, q, e, m);
      if ('error' in out) continue;
      const inv = modInverse(e, phi);
      return kind === 'd'
        ? {
            prompt: [`In RSA, p = ${p}, q = ${q} and the public exponent is e = ${e}.`, 'Find the private key d (the smallest positive one).'],
            ask: 'd',
            kind: 'number',
            value: out.d,
            tolerance: 0,
            answer: String(out.d),
            hint: 'φ(n) = (p − 1)(q − 1). Then d is the number with e × d ≡ 1 (mod φ): use the extended Euclidean algorithm, or try 1 + kφ until e divides it.',
            working: [out.steps[0]!, out.steps[1]!, ...('error' in inv ? [] : inv.steps), `d = ${out.d}.`],
          }
        : {
            prompt: [`In RSA, p = ${p}, q = ${q} and the public exponent is e = ${e}.`, `Encrypt the message M = ${m}.`],
            ask: 'The ciphertext C',
            kind: 'number',
            value: out.cipher,
            tolerance: 0,
            answer: String(out.cipher),
            hint: 'n = p × q, and C = M^e mod n. Square and reduce mod n as you go so the numbers stay small.',
            working: [out.steps[0]!, out.steps[4]!],
          };
    }
  },
  kmp(r) {
    for (;;) {
      const letters = pick(r, ['ab', 'ab', 'abc']);
      const n = int(r, 6, 8);
      const pattern = Array.from({ length: n }, (_, i) => (i === 0 ? 'a' : letters[int(r, 0, letters.length - 1)]!)).join('');
      const out = prefixTable(pattern);
      if (Math.max(...out.lps) < 2) continue;
      return {
        prompt: [`Build the KMP prefix table (also called the failure function or LPS array) for the pattern "${pattern}".`, 'Entry i is the length of the longest proper prefix of the first i + 1 characters that is also their suffix.'],
        ask: `The ${n} values, separated by spaces`,
        kind: 'text',
        answer: out.lps.join(' '),
        hint: 'The first value is always 0. For each next character, try to extend the current matching prefix; if the characters differ, fall back to the table value just before that prefix length and try again.',
        working: out.steps,
      };
    }
  },
  pipeline(r) {
    const kind = pick(r, ['speedup', 'speedup', 'stalls', 'amdahl'] as const);
    if (kind === 'stalls') {
      const k = pick(r, [4, 5, 6, 8]);
      const f = pick(r, [10, 15, 20, 25, 30]);
      const pen = pick(r, [1, 2, 3]);
      const out = stallSpeedup(k, f, pen);
      if ('error' in out) throw new Error(out.error);
      return {
        prompt: [`A ${k}-stage pipeline has equal stages. ${f}% of instructions are branches, and each branch costs ${pen} stall cycle${pen === 1 ? '' : 's'}.`, 'Find the speedup over the same processor without a pipeline.'],
        ask: 'Speedup',
        kind: 'number',
        value: out.value,
        tolerance: 0.011,
        answer: String(out.value),
        hint: 'Average cycles per instruction = 1 + (fraction that stall × penalty). Speedup = number of stages ÷ that.',
        working: out.steps,
      };
    }
    if (kind === 'amdahl') {
      const f = pick(r, [20, 25, 40, 50, 60, 75, 80, 90]);
      const s = pick(r, [2, 4, 5, 10, 20]);
      const out = amdahl(f, s);
      if ('error' in out) throw new Error(out.error);
      return {
        prompt: [`${f}% of a program's running time is spent in a part that is made ${s} times faster.`, "Find the overall speedup (Amdahl's law)."],
        ask: 'Overall speedup',
        kind: 'number',
        value: out.value,
        tolerance: 0.011,
        answer: String(out.value),
        hint: 'Speedup = 1 ÷ ((1 − f) + f ÷ s), with f as a fraction.',
        working: out.steps,
      };
    }
    const k = pick(r, [4, 5]);
    const delays = Array.from({ length: k }, () => int(r, 4, 12));
    const latch = pick(r, [0, 1, 1, 2]);
    const n = pick(r, [50, 100, 200, 1000]);
    const out = pipelineSpeedup(delays, latch, n);
    if ('error' in out) throw new Error(out.error);
    return {
      prompt: [`A ${k}-stage pipeline has stage delays of ${delays.join(', ')} ns${latch ? ` and a latch delay of ${latch} ns between stages` : ' and no latch delay'}.`, `Find the speedup for ${n} instructions over a processor with no pipeline (and no latches).`],
      ask: 'Speedup',
      kind: 'number',
      value: out.value,
      tolerance: 0.011,
      answer: String(out.value),
      hint: 'Clock cycle = slowest stage + latch. Pipelined time = (k + n − 1) cycles. Time without a pipeline = n × (sum of the stage delays).',
      working: out.steps,
    };
  },
  btree(r) {
    // Orders 3 and 5 overflow with an odd number of keys, so the middle key is never in doubt.
    const order = pick(r, [3, 3, 5]);
    for (;;) {
      const count = order === 3 ? int(r, 5, 7) : int(r, 6, 9);
      const keys: number[] = [];
      while (keys.length < count) {
        const k = int(r, 1, 19) * 5;
        if (!keys.includes(k)) keys.push(k);
      }
      const out = btreeInsertAll(keys, order);
      if ('error' in out || out.height < 2) continue;
      return {
        prompt: [`These keys are inserted, in this order, into an empty B-tree of order ${order} (at most ${order} children and ${order - 1} keys in a node):`, keys.join(', '), 'Which key or keys are in the root at the end?'],
        ask: 'The keys in the root, separated by spaces',
        kind: 'text',
        answer: out.levels[0]![0]!.join(' '),
        hint: `Put each key into its leaf. When a node gets ${order} keys, split it and move the middle key up; if the root splits, a new root is made.`,
        working: [...out.steps.flatMap((s) => s.notes), `Finished tree, level by level: ${out.levels.map((row) => row.map((n) => `[${n.join(' ')}]`).join(' ')).join(' / ')}.`],
      };
    }
  },
  tcp(r) {
    const threshold = pick(r, [8, 8, 16]);
    const variant = pick(r, ['reno', 'tahoe'] as const);
    const kind = pick(r, ['dup', 'dup', 'timeout'] as const);
    // Slow start reaches the threshold in round log2(threshold) + 1; the loss comes a few rounds later.
    const lossRound = Math.log2(threshold) + 1 + int(r, 1, 4);
    const askRound = lossRound + int(r, 2, 5);
    const out = tcpTrace(threshold, askRound, [{ round: lossRound, kind }], variant);
    if ('error' in out) throw new Error(out.error);
    const value = out.rounds[askRound - 1]!.cwnd;
    return {
      prompt: [
        `A TCP ${variant === 'reno' ? 'Reno' : 'Tahoe'} connection starts in slow start with a congestion window of 1 segment in round 1 and a threshold of ${threshold} segments.`,
        `${kind === 'dup' ? 'Three duplicate ACKs are received' : 'A timeout occurs'} in round ${lossRound}. Find the congestion window in round ${askRound}.`,
      ],
      ask: 'Window in segments',
      kind: 'number',
      value,
      answer: String(value),
      hint: `Double the window each round up to the threshold, then add 1 per round. At the loss, the threshold becomes half the window. ${variant === 'reno' && kind === 'dup' ? 'Reno continues from the new threshold after three duplicate ACKs.' : 'The window goes back to 1 and slow start begins again.'}`,
      working: out.rounds.map((x) => `Round ${x.round}: window ${x.cwnd}, threshold ${x.ssthresh}. ${x.why}${x.event ? ` ${lossName(x.event)} in this round.` : ''}`),
    };
  },
  topo(r) {
    for (;;) {
      const n = 6;
      const perm = Array.from({ length: n }, (_, i) => i + 1);
      for (let i = n - 1; i > 0; i--) {
        const j = int(r, 0, i);
        [perm[i], perm[j]] = [perm[j]!, perm[i]!];
      }
      const edges: [number, number][] = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (int(r, 0, 9) < 4) edges.push([perm[i]!, perm[j]!]);
      if (edges.length < 6 || edges.length > 9) continue;
      if (new Set(edges.flat()).size < n) continue;
      edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const text = edges.map(([a, b]) => `${a}->${b}`).join(', ');
      const out = kahn(parseTopo(text).graph!);
      // Skip graphs whose answer is just 1 2 3 4 5 6.
      if (out.order.every((v, i) => Number(v) === i + 1)) continue;
      return {
        prompt: [`A directed graph has vertices 1 to ${n} and the edges ${text}.`, 'Find the topological order that Kahn’s algorithm gives when it always takes the smallest-numbered vertex with in-degree 0.'],
        ask: `The ${n} vertices in order, separated by spaces`,
        kind: 'text',
        answer: out.order.join(' '),
        hint: 'Count the edges coming into each vertex. Output the smallest vertex with none, remove its outgoing edges, and repeat.',
        working: [`In-degrees at the start: ${Object.entries(out.start).map(([v, d]) => `${v}=${d}`).join(', ')}.`, ...out.steps.map((s) => s.note)],
      };
    }
  },
  counter(r) {
    const pool = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = int(r, 0, i);
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    const seq = pool.slice(0, int(r, 4, 7));
    if (Math.max(...seq) < 4) seq.push(7);
    const out = designCounter(seq, 'T');
    const row = out.rows[int(r, 0, out.rows.length - 1)]!;
    const values = row.values.join(' ');
    return {
      prompt: [`A synchronous counter with T flip-flops Q2, Q1, Q0 counts ${seq.join(' → ')} and then back to ${seq[0]}.`, `Find T2, T1 and T0 for the step from ${row.present} (${bin(row.present, 3)}) to ${row.next} (${bin(row.next, 3)}).`],
      ask: 'T2 T1 T0, separated by spaces',
      kind: 'text',
      answer: values,
      hint: 'A T flip-flop toggles when T = 1. Compare each bit of the present state with the same bit of the next state: T is 1 where they differ.',
      working: [`Present ${bin(row.present, 3)}, next ${bin(row.next, 3)}.`, ...out.names.map((q, i) => `${q}: ${bin(row.present, 3)[i]} → ${bin(row.next, 3)[i]}, so T${q.slice(1)} = ${row.values[i]}.`)],
    };
  },
  bellman(r) {
    for (;;) {
      const names = ['S', 'A', 'B', 'C', 'D'];
      const edges: string[] = [];
      const seen = new Set<string>();
      // A chain from S so that every node is reachable, then extra edges, some negative.
      for (let i = 1; i < names.length; i++) {
        const from = names[int(r, 0, i - 1)]!;
        edges.push(`${from}->${names[i]} ${int(r, 1, 9)}`);
        seen.add(`${from}>${names[i]}`);
      }
      for (let k = 0; k < 3; k++) {
        const a = names[int(r, 1, 4)]!;
        const b = names[int(r, 1, 4)]!;
        if (a === b || seen.has(`${a}>${b}`) || seen.has(`${b}>${a}`)) continue;
        seen.add(`${a}>${b}`);
        edges.push(`${a}->${b} ${int(r, -4, 6)}`);
      }
      if (!edges.some((e) => e.includes(' -'))) continue;
      const g = parseDirected(edges.join(', ')).graph!;
      const out = bellmanFord(g, 'S');
      if (out.negativeCycle) continue;
      const ordered = ['A', 'B', 'C', 'D'].map((n) => out.dist[g.nodes.indexOf(n)]!);
      return {
        prompt: [`A directed graph has the edges ${edges.join(', ')}.`, 'Find the shortest distances from S to A, B, C and D with the Bellman–Ford algorithm.'],
        ask: 'Distances to A, B, C and D, separated by spaces',
        kind: 'text',
        answer: ordered.join(' '),
        hint: 'Start with d(S) = 0 and every other distance infinite. Relax every edge: if d(u) + w < d(v), lower d(v). Repeat until a whole pass changes nothing.',
        working: out.passes.flatMap((p) => [`Pass ${p.pass}:`, ...(p.updates.length ? p.updates : ['nothing changed.'])]),
      };
    }
  },
  dft(r) {
    const xs: number[] = Array.from({ length: 4 }, () => int(r, -3, 5));
    if (!xs.some((v) => v !== 0)) xs[0] = 1;
    const out = dft(realSamples(xs), 4);
    if ('error' in out) throw new Error(out.error);
    const X = out.output;
    const kind = pick(r, ['even', 'one'] as const);
    const answer = kind === 'even' ? `${X[0]!.re} ${X[2]!.re}` : `${X[1]!.re} ${X[1]!.im}`;
    return {
      prompt: [`x[n] = {${xs.join(', ')}} for n = 0 to 3.`, kind === 'even' ? 'Find X[0] and X[2] of its 4-point DFT.' : 'Find the real and imaginary parts of X[1] of its 4-point DFT.'],
      ask: kind === 'even' ? 'X[0] and X[2], separated by a space' : 'Real part, then imaginary part, separated by a space',
      kind: 'text',
      answer,
      hint: 'For N = 4 the twiddle factors W^0 … W^3 are 1, −j, −1, j. X[k] = Σ x[n]·W^(kn), with kn taken mod 4.',
      working: out.steps,
    };
  },
  mux(r) {
    for (;;) {
      const ones = [0, 1, 2, 3, 4, 5, 6, 7].filter(() => int(r, 0, 1) === 1);
      if (ones.length < 2 || ones.length > 6) continue;
      const dataVar = pick(r, ['A', 'C'] as const);
      const out = muxImplement({ vars: ['A', 'B', 'C'], ones, dontCares: [] }, dataVar);
      if ('error' in out) throw new Error(out.error);
      if (new Set(out.inputs).size < 3) continue;
      return {
        prompt: [`F(A, B, C) = Σm(${ones.join(', ')}) is built with a 4:1 multiplexer. ${dataVar} goes to the data inputs and ${out.selects.join(', ')} drive the select lines (${out.selects[0]} is the more significant).`, 'Find the data inputs I0, I1, I2 and I3.'],
        ask: `I0 I1 I2 I3, each 0, 1, ${dataVar} or ${dataVar}', separated by spaces`,
        kind: 'text',
        answer: out.inputs.join(' '),
        hint: `For each input, look at the two minterms it covers (${dataVar} = 0 and ${dataVar} = 1): both 0 gives 0, both 1 gives 1, only the ${dataVar} = 1 one gives ${dataVar}, only the other gives ${dataVar}'.`,
        working: out.steps,
      };
    }
  },
  eigen(r) {
    for (;;) {
      const l1 = int(r, -3, 6);
      const l2 = int(r, -3, 6);
      if (l1 === l2) continue;
      const a = int(r, -4, 6);
      const d = l1 + l2 - a;
      const bc = a * d - l1 * l2;
      if (bc === 0) continue;
      const divisors = [1, 2, 3, 4, 5, 6].filter((k) => bc % k === 0);
      const b = pick(r, divisors) * pick(r, [1, -1]);
      const c = bc / b;
      if (Math.abs(c) > 9 || Math.abs(d) > 9) continue;
      const out = eigen([[a, b], [c, d]]);
      const sorted = [l1, l2].sort((x, y) => y - x);
      return {
        prompt: [`A = [${a} ${b}; ${c} ${d}] (rows separated by the semicolon).`, 'Find its two eigenvalues.'],
        ask: 'Both eigenvalues, larger first, separated by a space',
        kind: 'text',
        answer: sorted.join(' '),
        hint: 'For a 2×2 matrix the characteristic equation is λ² − (trace)λ + determinant = 0. The eigenvalues add up to the trace and multiply to the determinant.',
        working: out.steps.slice(0, 4),
      };
    }
  },
  inode(r) {
    const block = pick(r, [1024, 2048, 4096]);
    const pointer = pick(r, [2, 4]);
    const direct = pick(r, [8, 10, 12]);
    const double = pick(r, [0, 0, 1]);
    const out = inodeMaxFile({ block, pointer, direct, single: 1, double, triple: 0 });
    if ('error' in out) throw new Error(out.error);
    const value = out.maxBytes / 1024;
    return {
      prompt: [`A file system uses ${block}-byte blocks and ${pointer}-byte block addresses. An inode has ${direct} direct pointers, 1 single indirect pointer${double ? ' and 1 double indirect pointer' : ' and no double or triple indirect pointers'}.`, 'Find the largest file size in KB (1 KB = 1024 bytes).'],
      ask: 'Largest file in KB',
      kind: 'number',
      value,
      answer: String(value),
      hint: 'Pointers per block = block size ÷ address size. Data blocks = direct + p (single) + p² (double). Multiply by the block size.',
      working: out.steps,
    };
  },
  kmeans(r) {
    for (;;) {
      const values = new Set<number>();
      while (values.size < 6) values.add(int(r, 1, 30));
      const xs = [...values];
      const out = kmeans(xs.map((v) => [v]), [1, 2], 'euclidean');
      if (!out.converged || out.iterations.length < 2 || out.iterations.some((it) => it.notes.length)) continue;
      const cs = out.centroids.map((c) => c[0]!);
      if (cs.some((c) => !Number.isInteger(c * 2))) continue;
      return {
        prompt: [`Cluster the values ${xs.join(', ')} into k = 2 groups with k-means.`, `Start with C1 = ${xs[0]} and C2 = ${xs[1]} (the first two values) and repeat until no value changes cluster.`],
        ask: 'The final centroids, C1 then C2, separated by a space',
        kind: 'text',
        answer: cs.map((c) => String(c)).join(' '),
        hint: 'Each pass: put every value with the nearer centroid, then replace each centroid by the mean of its values.',
        working: out.iterations.map((it) => `Pass ${it.iteration}: C1 = ${showCoord(it.centroids[0]![0]!)}, C2 = ${showCoord(it.centroids[1]![0]!)}. C1 gets ${xs.filter((_, i) => it.assign[i] === 0).join(', ')}; C2 gets ${xs.filter((_, i) => it.assign[i] === 1).join(', ')}. New centroids ${showCoord(it.updated[0]![0]!)} and ${showCoord(it.updated[1]![0]!)}.`),
      };
    }
  },
  entropy(r) {
    const round3 = (v: number) => Number(v.toFixed(3));
    if (r() < 0.4) {
      const p = int(r, 1, 9);
      let n = int(r, 1, 9);
      if (n === p) n = p === 9 ? 1 : p + 1;
      const h = entropy([p, n]);
      return {
        prompt: [`A training set has ${p} positive and ${n} negative examples.`, 'Find its entropy in bits, to 3 decimal places.'],
        ask: 'Entropy in bits',
        kind: 'number',
        value: round3(h),
        tolerance: 0.002,
        answer: show3(h),
        hint: 'Entropy = −p₊ log₂ p₊ − p₋ log₂ p₋, where p₊ and p₋ are the fractions of positive and negative examples.',
        working: [`p₊ = ${p}/${p + n}, p₋ = ${n}/${p + n}.`, `Entropy = −(${p}/${p + n})log₂(${p}/${p + n}) − (${n}/${p + n})log₂(${n}/${p + n}) = ${show3(h)} bits.`],
      };
    }
    for (;;) {
      const [a, b, c, d] = [int(r, 0, 6), int(r, 0, 6), int(r, 0, 6), int(r, 0, 6)];
      if (a + b < 2 || c + d < 2 || a + c === 0 || b + d === 0) continue;
      const total = a + b + c + d;
      const before = entropy([a + c, b + d]);
      const [h1, h2] = [entropy([a, b]), entropy([c, d])];
      const after = ((a + b) / total) * h1 + ((c + d) / total) * h2;
      const gain = before - after;
      if (gain < 0.01) continue;
      return {
        prompt: [
          `A set of ${total} examples has ${a + c} positive and ${b + d} negative. Attribute A splits it into two branches:`,
          `A = yes: ${a} positive, ${b} negative.`,
          `A = no: ${c} positive, ${d} negative.`,
          'Find the information gain of A, to 3 decimal places.',
        ],
        ask: 'Information gain',
        kind: 'number',
        value: round3(gain),
        tolerance: 0.002,
        answer: show3(gain),
        hint: 'Gain = entropy of the whole set − the weighted average of the entropies of the two branches. A branch with only one class has entropy 0.',
        working: [
          `Entropy before = ${show3(before)} (${a + c} positive, ${b + d} negative).`,
          `Entropy(A = yes) = ${show3(h1)}; Entropy(A = no) = ${show3(h2)}.`,
          `Entropy after = (${a + b}/${total})(${show3(h1)}) + (${c + d}/${total})(${show3(h2)}) = ${show3(after)}.`,
          `Gain = ${show3(before)} − ${show3(after)} = ${show3(gain)}.`,
        ],
      };
    }
  },
  bayes(r) {
    for (;;) {
      const yes = int(r, 4, 9);
      const no = int(r, 3, 8);
      const [a, b] = [int(r, 1, yes), int(r, 1, yes)];
      const [c, d] = [int(r, 1, no), int(r, 1, no)];
      const total = yes + no;
      const sy = (yes / total) * (a / yes) * (b / yes);
      const sn = (no / total) * (c / no) * (d / no);
      const p = sy / (sy + sn);
      if (sn === 0 || p < 0.05 || p > 0.95) continue;
      const show = (v: number) => String(Number(v.toPrecision(3)));
      return {
        prompt: [
          `A training set has ${yes} Yes rows and ${no} No rows.`,
          `Of the Yes rows, ${a} have A = x and ${b} have B = y.`,
          `Of the No rows, ${c} have A = x and ${d} have B = y.`,
          'Using naive Bayes without smoothing, find P(Yes | A = x, B = y) to 3 decimal places.',
        ],
        ask: 'P(Yes | A = x, B = y)',
        kind: 'number',
        value: Number(p.toFixed(3)),
        tolerance: 0.002,
        answer: String(Number(p.toFixed(3))),
        hint: 'Score(Yes) = P(Yes) × P(x | Yes) × P(y | Yes), and the same for No. The answer is Score(Yes) ÷ (Score(Yes) + Score(No)).',
        working: [
          `Score(Yes) = ${yes}/${total} × ${a}/${yes} × ${b}/${yes} = ${show(sy)}.`,
          `Score(No) = ${no}/${total} × ${c}/${no} × ${d}/${no} = ${show(sn)}.`,
          `P(Yes | x, y) = ${show(sy)} ÷ (${show(sy)} + ${show(sn)}) = ${Number(p.toFixed(3))}.`,
        ],
      };
    }
  },
  knn(r) {
    for (;;) {
      const seen = new Set<string>();
      const rows: { x: number[]; label: string }[] = [];
      while (rows.length < 6) {
        const x = [int(r, 0, 9), int(r, 0, 9)];
        if (seen.has(x.join())) continue;
        seen.add(x.join());
        rows.push({ x, label: rows.length % 2 ? 'B' : 'A' });
      }
      const point = [int(r, 1, 8), int(r, 1, 8)];
      if (seen.has(point.join())) continue;
      const out = nearestNeighbours(rows, point, 3, 'euclidean');
      // No equal distances anywhere, so the three nearest are not in doubt.
      const ds = out.neighbours.map((n) => Math.round(n.d * n.d));
      if (new Set(ds).size !== ds.length) continue;
      return {
        prompt: [`Training examples: ${rows.map((row) => `(${row.x.join(', ')}) ${row.label}`).join('; ')}.`, `Classify the point (${point.join(', ')}) with k = 3 and Euclidean distance.`],
        ask: 'The class, A or B',
        kind: 'text',
        answer: out.predicted,
        hint: 'Work out the squared distance to each example, pick the three smallest, and take the class that appears most among them.',
        working: [
          `Squared distances: ${out.neighbours.map((n, i) => `(${n.x.join(', ')}) ${n.label}: ${ds[i]}`).join('; ')}.`,
          `The three nearest are ${out.nearest.map((n) => `(${n.x.join(', ')}) ${n.label}`).join(', ')}.`,
          `Votes: ${out.votes.map((v) => `${v.label} ${v.count}`).join(', ')}, so the class is ${out.predicted}.`,
        ],
      };
    }
  },
  confusion(r) {
    const c = { tp: int(r, 5, 60), fp: int(r, 1, 30), fn: int(r, 1, 30), tn: int(r, 5, 80) };
    const out = classMetrics(c);
    const wanted = pick(r, ['precision', 'recall', 'f1', 'accuracy', 'specificity'] as const);
    const m = out.metrics.find((x) => x.id === wanted)!;
    const value = Number(m.value!.toFixed(3));
    return {
      prompt: [`A classifier gives TP = ${c.tp}, FP = ${c.fp}, FN = ${c.fn} and TN = ${c.tn}.`, `Find the ${m.id === 'f1' ? 'F1 score' : m.name.toLowerCase()} as a decimal, to 3 decimal places.`],
      ask: m.name,
      kind: 'number',
      value,
      tolerance: 0.002,
      answer: String(value),
      hint: `${m.name} = ${m.formula}.`,
      working: [`${m.name} = ${m.formula} = ${m.working} = ${value}.`],
    };
  },
  gradient(r) {
    for (;;) {
      const x1 = int(r, 1, 3);
      const x2 = x1 + int(r, 1, 2);
      const pairs: [number, number][] = [[x1, int(r, 1, 9)], [x2, int(r, 1, 9)]];
      const rate = pick(r, [0.1, 0.05, 0.01]);
      const w0 = pick(r, [0, 0, 1]);
      const out = gradientDescent(pairs, { w: w0, b: 0, rate, steps: 1, form: 'half' });
      const s = out.steps[0]!;
      const askW = r() < 0.6;
      const value = Number((askW ? s.newW : s.newB).toFixed(4));
      if (Math.abs(askW ? s.dw : s.db) < 1e-9) continue;
      return {
        prompt: [
          `Fit y = wx + b to the points (${pairs[0]![0]}, ${pairs[0]![1]}) and (${pairs[1]![0]}, ${pairs[1]![1]}) by gradient descent with cost J = (1/2n) Σ(ŷ − y)².`,
          `Start from w = ${w0}, b = 0 with learning rate ${rate}. Find ${askW ? 'w' : 'b'} after one step.`,
        ],
        ask: `${askW ? 'w' : 'b'} after one step`,
        kind: 'number',
        value,
        tolerance: 0.0006,
        answer: String(value),
        hint: `Work out ŷ − y for both points with the starting values. ${askW ? '∂J/∂w = (1/n) Σ(ŷ − y)x' : '∂J/∂b = (1/n) Σ(ŷ − y)'}, and the new value is the old one minus the learning rate times that gradient.`,
        working: [`Errors ŷ − y: ${s.rows.map((row) => showG(row.error)).join(' and ')}.`, askW ? s.working[0]! : s.working[1]!, askW ? s.working[2]! : s.working[3]!],
      };
    }
  },
  logic(r) {
    const lit = (v: string) => (r() < 0.35 ? `~${v}` : v);
    const ops = ['&', '|', '->', '<->', 'xor'] as const;
    const three = r() < 0.6;
    const text = three ? `(${lit('p')} ${pick(r, ops)} ${lit('q')}) ${pick(r, ops)} ${lit('r')}` : `${r() < 0.3 ? '~' : ''}(${lit('p')} ${pick(r, ops)} ${lit('q')}) ${pick(r, ops)} ${lit(pick(r, ['p', 'q']))}`;
    const parsed = parseFormula(text);
    const table = logicTable(parsed.formula!, parsed.variables!);
    const shown = showFormula(parsed.formula!);
    const tf = (v: boolean) => (v ? 'T' : 'F');
    return {
      prompt: [`Build the truth table of ${shown}.`, `In how many of its ${table.rows.length} rows is the formula true?`],
      ask: 'Number of rows where it is true',
      kind: 'number',
      value: table.trueCount,
      tolerance: 0,
      answer: String(table.trueCount),
      hint: 'p → q is false only when p is true and q is false. p ↔ q is true when both sides match. p ⊕ q is true when they differ.',
      working: [
        `Rows in the order ${table.variables.join(', ')} = ${table.rows.map((row) => row.slice(0, table.variables.length).map(tf).join('')).join(', ')}.`,
        `Value of the formula in each row: ${table.result.map(tf).join(', ')}.`,
        table.summary,
      ],
    };
  },
  closure(r) {
    for (;;) {
      const wanted = int(r, 3, 5);
      const seen = new Set<string>();
      const pairs: [number, number][] = [];
      while (pairs.length < wanted) {
        const [a, b] = [int(r, 0, 3), int(r, 0, 3)];
        if (a === b || seen.has(`${a},${b}`)) continue;
        seen.add(`${a},${b}`);
        pairs.push([a, b]);
      }
      const out = analyseRelation({ elements: ['1', '2', '3', '4'], pairs });
      const added = out.closures.transitive.added;
      if (added.length < 1 || added.length > 7) continue;
      return {
        prompt: [`On the set {1, 2, 3, 4}, R = {${pairs.map(([a, b]) => `(${a + 1}, ${b + 1})`).join(', ')}}.`, 'How many pairs must be added to R to get its transitive closure?'],
        ask: 'Number of pairs to add',
        kind: 'number',
        value: added.length,
        tolerance: 0,
        answer: String(added.length),
        hint: 'Whenever (a, b) and (b, c) are present, (a, c) must be too. Keep going until nothing new appears; a path that returns to its start adds a loop such as (1, 1).',
        working: [`Pairs to add: ${added.join(', ')}.`, `The transitive closure has ${out.closures.transitive.size} pairs: the ${pairs.length} given and ${added.length} new.`],
      };
    }
  },
  sets(r) {
    const [x, y] = pick(r, [['tea', 'coffee'], ['cricket', 'football'], ['Python', 'Java'], ['Maths', 'Physics'], ['Hindi', 'English']] as const);
    const both = int(r, 4, 18);
    const onlyX = int(r, 5, 30);
    const onlyY = int(r, 5, 30);
    const neither = int(r, 3, 20);
    const a = onlyX + both;
    const b = onlyY + both;
    const total = a + b - both + neither;
    const union = a + b - both;
    const kind = pick(r, ['neither', 'atLeastOne', 'exactlyOne', 'both'] as const);
    const start = `In a group of ${total} students, ${a} like ${x} and ${b} like ${y}.`;
    const unionLine = `|A ∪ B| = |A| + |B| − |A ∩ B| = ${a} + ${b} − ${both} = ${union}.`;
    const q =
      kind === 'neither'
        ? { prompt: [start, `${both} like both. How many like neither?`], ask: 'Students who like neither', value: neither, working: [unionLine, `Neither = total − |A ∪ B| = ${total} − ${union} = ${neither}.`] }
        : kind === 'atLeastOne'
          ? { prompt: [start, `${both} like both. How many like at least one of the two?`], ask: 'Students who like at least one', value: union, working: [unionLine] }
          : kind === 'exactlyOne'
            ? { prompt: [start, `${both} like both. How many like exactly one of the two?`], ask: 'Students who like exactly one', value: onlyX + onlyY, working: [`Only ${x}: ${a} − ${both} = ${onlyX}. Only ${y}: ${b} − ${both} = ${onlyY}.`, `Exactly one = ${onlyX} + ${onlyY} = ${onlyX + onlyY}.`] }
            : { prompt: [start, `${neither} like neither. How many like both?`], ask: 'Students who like both', value: both, working: [`At least one = ${total} − ${neither} = ${union}.`, `|A ∩ B| = |A| + |B| − |A ∪ B| = ${a} + ${b} − ${union} = ${both}.`] };
    return {
      prompt: q.prompt,
      ask: q.ask,
      kind: 'number',
      value: q.value,
      tolerance: 0,
      answer: String(q.value),
      hint: 'Draw two overlapping circles. |A ∪ B| = |A| + |B| − |A ∩ B|, because adding the two sets counts the overlap twice.',
      working: q.working,
    };
  },
  arrange(r) {
    const kind = pick(r, ['word', 'word', 'choose', 'arrange'] as const);
    if (kind === 'word') {
      const word = pick(r, ['LETTER', 'BANANA', 'APPLE', 'COFFEE', 'LEVEL', 'BALLOON', 'SUCCESS', 'COLLEGE', 'PEPPER', 'ASSESS', 'INDIA', 'ALGEBRA', 'GOOGLE', 'ENGINEER', 'COMMITTEE', 'ARRANGE', 'MATRIX', 'STATISTICS'] as const);
      const out = wordArrangements(word).result!;
      return {
        prompt: [`In how many different ways can all the letters of the word ${word} be arranged in a row?`],
        ask: 'Number of arrangements',
        kind: 'number',
        value: Number(out.value),
        tolerance: 0,
        answer: String(out.value),
        hint: 'Count the letters (n) and how often each repeated letter appears. Answer = n! divided by the factorial of each repeat count.',
        working: [out.repeats.length ? `${out.length} letters; repeated: ${out.repeats.map((x) => `${x.letter} × ${x.count}`).join(', ')}.` : `${out.length} letters, all different.`, out.working],
      };
    }
    const n = int(r, 5, 10);
    const k = int(r, 2, Math.min(4, n - 2));
    const row = countWays(n, k).find((x) => x.id === (kind === 'choose' ? 'combinations' : 'permutations'))!;
    return {
      prompt: [kind === 'choose' ? `A committee of ${k} is to be chosen from ${n} people. In how many ways can this be done?` : `${k} different prizes (first, second and so on) are given to ${k} of ${n} students, one prize each. In how many ways can this be done?`],
      ask: 'Number of ways',
      kind: 'number',
      value: Number(row.value),
      tolerance: 0,
      answer: String(row.value),
      hint: kind === 'choose' ? 'The order of the members does not matter, so use combinations: nCr = n! / (r! (n − r)!).' : 'The prizes are different, so the order matters: use permutations, nPr = n! / (n − r)!.',
      working: [row.use, `${row.formula}: ${row.working}`, `Answer: ${groupDigits(row.value)}.`],
    };
  },
  gcd(r) {
    const g0 = (x: number, y: number): number => (y ? g0(y, x % y) : x);
    for (;;) {
      const g = int(r, 2, 36);
      const m = int(r, 2, 19);
      const n = int(r, 2, 19);
      if (m === n || g0(m, n) !== 1) continue;
      const out = euclid(g * Math.max(m, n), g * Math.min(m, n));
      if (out.steps.length < 2) continue;
      const wantLcm = r() < 0.35;
      return {
        prompt: [wantLcm ? `Find the lcm of ${out.a} and ${out.b}.` : `Use the Euclidean algorithm to find the gcd of ${out.a} and ${out.b}.`],
        ask: wantLcm ? 'lcm' : 'gcd',
        kind: 'number',
        value: wantLcm ? Number(out.lcm) : out.gcd,
        tolerance: 0,
        answer: String(wantLcm ? out.lcm : out.gcd),
        hint: wantLcm ? 'Find the gcd first by repeated division, then lcm = a × b / gcd.' : 'Divide the larger by the smaller, then the divisor by the remainder, and repeat. The last remainder that is not zero is the gcd.',
        working: [...out.lines, `gcd = ${out.gcd}.`, ...(wantLcm ? [out.lcmLine] : [])],
      };
    }
  },
  totient(r) {
    for (;;) {
      const n = int(r, 12, 240);
      const f = factorise(n);
      if (f.prime || f.factors.length > 3) continue;
      return {
        prompt: [`Find φ(${n}), the number of whole numbers from 1 to ${n} that are coprime to ${n}.`],
        ask: `φ(${n})`,
        kind: 'number',
        value: f.phi,
        tolerance: 0,
        answer: String(f.phi),
        hint: 'Write n as a product of primes. Then φ(n) = n × (1 − 1/p) for each different prime p.',
        working: [f.text + '.', f.phiLine + '.'],
      };
    }
  },
  joins(r) {
    for (;;) {
      const keys = (count: number, lo: number, hi: number, nullable: boolean) => Array.from({ length: count }, () => (nullable && r() < 0.15 ? null : String(int(r, lo, hi))));
      const lk = keys(int(r, 4, 5), 1, 4, true);
      const rk = keys(int(r, 3, 4), 2, 6, false);
      const left: RelTable = { name: 'R', columns: ['k', 'a'], rows: lk.map((k, i) => [k, `a${i + 1}`]) };
      const right: RelTable = { name: 'S', columns: ['k', 'b'], rows: rk.map((k, i) => [k, `b${i + 1}`]) };
      const kind = pick(r, ['inner', 'left', 'right', 'full'] as const);
      const out = joinTables(left, right, kind).result!;
      if (out.matchedPairs < 1 || out.leftAlone.length + out.rightAlone.length < 1) continue;
      return {
        prompt: [
          `Table R has ${lk.length} rows; its column k holds ${lk.map((k) => k ?? 'NULL').join(', ')}.`,
          `Table S has ${rk.length} rows; its column k holds ${rk.join(', ')}.`,
          `How many rows does this query return? ${out.sql}`,
        ],
        ask: 'Number of rows',
        kind: 'number',
        value: out.sizes[kind],
        tolerance: 0,
        answer: String(out.sizes[kind]),
        hint: 'Count the matching pairs first: a value that appears m times in R and n times in S gives m × n pairs. NULL matches nothing. Then add the unmatched rows the join keeps.',
        working: [
          `Rows of R with no partner: ${out.leftAlone.length ? out.leftAlone.join(', ') : 'none'}. Rows of S with no partner: ${out.rightAlone.length ? out.rightAlone.join(', ') : 'none'}.`,
          `${JOIN_INFO[kind].name}: ${out.count}.`,
        ],
      };
    }
  },
  ipfrag(r) {
    for (;;) {
      const total = 100 * int(r, 12, 60);
      const mtu = pick(r, [576, 620, 700, 1000, 1200, 1500] as const);
      const out = fragmentDatagram(total, 20, [mtu]).result!;
      const count = out.final.length;
      if (count < 2 || count > 8) continue;
      const lastOne = out.final[count - 1]!;
      const hop = out.hops[0]!;
      const kind = pick(r, ['count', 'offset', 'length'] as const);
      const start = `An IPv4 datagram with a total length of ${total} bytes (20-byte header) must cross a link whose MTU is ${mtu} bytes.`;
      const table = out.final.map((f) => `#${f.index}: ${f.dataBytes} data bytes, total ${f.totalLength}, offset ${f.offset}, MF ${f.moreFragments ? 1 : 0}`).join('; ');
      const q =
        kind === 'count'
          ? { line: 'Into how many fragments is it cut?', ask: 'Number of fragments', value: count }
          : kind === 'offset'
            ? { line: 'What is the value of the fragment offset field in the last fragment?', ask: 'Offset field of the last fragment', value: lastOne.offset }
            : { line: 'What is the total length of the last fragment, in bytes?', ask: 'Total length of the last fragment', value: lastOne.totalLength };
      return {
        prompt: [start, q.line],
        ask: q.ask,
        kind: 'number',
        value: q.value,
        tolerance: 0,
        answer: String(q.value),
        hint: 'Data = total − 20. Each fragment carries at most (MTU − 20) rounded down to a multiple of 8. The offset field is the first data byte divided by 8.',
        working: [`Data = ${total} − 20 = ${out.dataBytes} bytes.`, hop.maxDataLine, table + '.'],
      };
    }
  },
  cyk(r) {
    const grammars = ['S -> AB | BC\nA -> BA | a\nB -> CC | b\nC -> AB | a', 'S -> AB | BB\nA -> BA | a\nB -> AA | b', 'S -> AC | AB\nC -> SB\nA -> a\nB -> b | BB'] as const;
    const text = pick(r, grammars);
    const g = parseCnf(text).grammar!;
    const input = Array.from({ length: int(r, 2, 3) }, () => pick(r, ['a', 'b'] as const)).join('');
    const out = cyk(g, input);
    const top = out.rows[input.length - 1]![0]!;
    const answer = top.variables.length ? [...top.variables].sort().join(', ') : 'none';
    return {
      prompt: [`Grammar in Chomsky normal form (start symbol ${g.start}): ${text.split('\n').join('; ')}.`, `Using the CYK algorithm, which variables generate the string ${input}?`],
      ask: 'Variables in alphabetical order, or none',
      kind: 'text',
      answer,
      hint: 'First find the variables for each single symbol. Then, for every way of splitting the string in two, look for a rule A -> BC with B generating the left part and C the right part.',
      working: [
        `Length 1: ${out.rows[0]!.map((c) => `${c.substring} gives ${c.variables.length ? c.variables.join(', ') : 'nothing'}`).join('; ')}.`,
        ...out.rows.slice(1).flat().map((c) => `${c.substring}: ${c.reasons.length ? c.reasons.join('; ') : 'no rule fits, so the cell is empty'}.`),
        `So ${input} is generated by ${answer}${out.accepted ? `, and it is in the language because ${g.start} is among them` : `, and it is not in the language because ${g.start} is not among them`}.`,
      ],
    };
  },
  handshake(r) {
    for (;;) {
      const kind = pick(r, ['edges', 'vertices', 'missing'] as const);
      if (kind === 'vertices') {
        const d = int(r, 3, 6);
        const n = int(r, d + 1, 12);
        if ((n * d) % 2) continue;
        const e = (n * d) / 2;
        return {
          prompt: [`Every vertex of a graph has degree ${d}, and the graph has ${e} edges.`, 'How many vertices does it have?'],
          ask: 'Number of vertices',
          kind: 'number',
          value: n,
          tolerance: 0,
          answer: String(n),
          hint: 'The sum of the degrees is twice the number of edges. If every vertex has degree d, the sum is n × d.',
          working: [`n × ${d} = 2 × ${e} = ${2 * e}.`, `n = ${2 * e} / ${d} = ${n}.`],
        };
      }
      // A real simple graph is drawn first, so the degrees in the question always belong to some graph.
      const n = int(r, 5, 7);
      const deg = Array<number>(n).fill(0);
      let e = 0;
      for (let x = 0; x < n; x++) for (let y = x + 1; y < n; y++) if (r() < 0.5) {
        deg[x]!++;
        deg[y]!++;
        e++;
      }
      if (deg.some((d) => d === 0) || e < 5) continue;
      if (kind === 'edges') {
        return {
          prompt: [`The ${n} vertices of a simple graph have degrees ${deg.join(', ')}.`, 'How many edges does the graph have?'],
          ask: 'Number of edges',
          kind: 'number',
          value: e,
          tolerance: 0,
          answer: String(e),
          hint: 'Handshake lemma: the sum of all the degrees is twice the number of edges, because each edge is counted at both of its ends.',
          working: [`Sum of degrees = ${deg.join(' + ')} = ${2 * e}.`, `Edges = ${2 * e} / 2 = ${e}.`],
        };
      }
      const known = deg.slice(0, n - 1);
      const rest = deg[n - 1]!;
      return {
        prompt: [`A simple graph has ${e} edges and ${n} vertices. ${n - 1} of the vertices have degrees ${known.join(', ')}.`, 'What is the degree of the remaining vertex?'],
        ask: 'Degree of the last vertex',
        kind: 'number',
        value: rest,
        tolerance: 0,
        answer: String(rest),
        hint: 'All the degrees together add up to twice the number of edges.',
        working: [`Sum of all degrees = 2 × ${e} = ${2 * e}.`, `Known degrees add up to ${known.join(' + ')} = ${2 * e - rest}.`, `Remaining degree = ${2 * e} − ${2 * e - rest} = ${rest}.`],
      };
    }
  },
  lp(r) {
    for (;;) {
      const [a, b] = [int(r, 2, 9), int(r, 2, 9)];
      const p = int(r, 6, 14);
      const q = int(r, 3, p - 2);
      const s = int(r, 3, p - 2);
      if (a === b || q + s <= p) continue;
      const problem = parseLp(`max ${a}x + ${b}y`, `x + y <= ${p}\nx <= ${q}\ny <= ${s}`).problem!;
      const out = solveLp(problem);
      if (out.status !== 'optimal' || out.best.length !== 1) continue;
      return {
        prompt: [`${problem.objectiveText}`, `subject to ${problem.constraints.map((c) => c.text).join(', ')}, x ≥ 0, y ≥ 0.`, 'What is the maximum value of z?'],
        ask: 'Maximum z',
        kind: 'number',
        value: out.value!,
        tolerance: 0,
        answer: showLp(out.value!),
        hint: 'Find the corners of the feasible region (where two boundary lines meet and every constraint holds), then work out z at each corner.',
        working: [`Corners: ${out.corners.map((c) => `(${showLp(c.x)}, ${showLp(c.y)}) gives z = ${showLp(c.z)}`).join('; ')}.`, out.answer + '.'],
      };
    }
  },
  interp(r) {
    for (;;) {
      const quadratic = r() < 0.6;
      const xs: number[] = [];
      while (xs.length < (quadratic ? 3 : 2)) {
        const x = int(r, 0, 8);
        if (!xs.includes(x)) xs.push(x);
      }
      xs.sort((u, v) => u - v);
      const [a, b, c] = [quadratic ? int(r, -2, 3) : 0, int(r, -4, 5), int(r, -5, 9)];
      if (quadratic ? a === 0 : b === 0) continue;
      const at = int(r, xs[0]! + 1, xs[xs.length - 1]! - 1);
      if (xs.includes(at) || xs[xs.length - 1]! - xs[0]! < 2) continue;
      const points = xs.map((x) => ({ x: makeQ(x), y: makeQ(a * x * x + b * x + c) }));
      const out = interpolate(points, makeQ(at));
      const value = Number(out.value.n) / Number(out.value.d);
      return {
        prompt: [`A function has the values ${points.map((p) => `f(${showQ(p.x)}) = ${showQ(p.y)}`).join(', ')}.`, `Use ${quadratic ? 'the Lagrange (or Newton) polynomial through all three points' : 'linear interpolation'} to estimate f(${at}).`],
        ask: `f(${at})`,
        kind: 'number',
        value,
        tolerance: 0.001,
        answer: showQ(out.value),
        hint: quadratic ? 'P(x) = Σ y_i L_i(x), where L_i(x) is the product of (x − x_j)/(x_i − x_j) over the other points.' : 'On a straight line, f(x) = y0 + (y1 − y0)(x − x0)/(x1 − x0).',
        working: [...out.lagrange.map((t) => t.working), out.valueText + '.', `The polynomial is ${out.polynomial}.`],
      };
    }
  },
  turing(r) {
    const machines = [
      { what: 'adds 1 to a binary number', rules: 'q0 0 -> q0 0 R\nq0 1 -> q0 1 R\nq0 _ -> q1 _ L\nq1 1 -> q1 0 L\nq1 0 -> qa 1 S\nq1 _ -> qa 1 S' },
      { what: 'changes the bits of a binary string', rules: 'q0 0 -> q0 0 R\nq0 1 -> q0 1 R\nq0 _ -> q1 _ L\nq1 0 -> q1 0 L\nq1 1 -> q2 1 L\nq1 _ -> qa _ R\nq2 0 -> q2 1 L\nq2 1 -> q2 0 L\nq2 _ -> qa _ R' },
      { what: 'changes the bits of a binary string', rules: 'q0 0 -> q0 1 R\nq0 1 -> q0 0 R\nq0 _ -> qa _ L' },
    ] as const;
    const pickOne = pick(r, machines);
    const m = parseTm(pickOne.rules, 'qa').machine!;
    const input = Array.from({ length: int(r, 3, 5) }, () => pick(r, ['0', '1'] as const)).join('');
    const out = runTm(m, input);
    return {
      prompt: [`A Turing machine starts in q0 on the first symbol of ${input}. Its rules, as (state, read) → (state, write, move), are: ${m.rules.map((x) => x.text).join('; ')}.`, 'What is written on the tape when it halts in qa?'],
      ask: 'Tape contents (without blanks)',
      kind: 'text',
      answer: out.finalTape,
      hint: 'Trace it one move at a time: find the rule for the current state and the symbol under the head, write, move, change state. Blank cells are _.',
      working: [`First moves: ${out.steps.slice(0, 6).map((s) => s.id).join(' ⊢ ')} ⊢ …`, `It halts after ${out.moves} moves with ${out.finalTape} on the tape.`],
    };
  },
  queue(r) {
    const mu = int(r, 4, 12);
    const lambda = int(r, 2, mu - 1);
    const out = solveQueue({ model: 'mm1', lambda, mu, extra: 1 }).result!;
    const kind = pick(r, ['l', 'lq', 'w', 'wq'] as const);
    const isTime = kind === 'w' || kind === 'wq';
    const value = isTime ? out[kind] * 60 : out[kind];
    const asked = {
      l: { line: 'What is the average number of customers in the system (waiting or being served)?', ask: 'Average number in the system, L' },
      lq: { line: 'What is the average number of customers waiting in the queue (not counting the one being served)?', ask: 'Average number in the queue, Lq' },
      w: { line: 'How long does a customer spend in the system on average, in minutes?', ask: 'Average time in the system, W (minutes)' },
      wq: { line: 'How long does a customer wait in the queue before service starts on average, in minutes?', ask: 'Average wait in the queue, Wq (minutes)' },
    }[kind];
    const show = (id: string) => {
      const l = out.lines.find((x) => x.id === id)!;
      return `${l.name} = ${l.formula} = ${l.text}`;
    };
    return {
      prompt: [`Customers arrive at a single counter at random, on average ${lambda} per hour. The server can serve ${mu} per hour on average (an M/M/1 queue).`, asked.line],
      ask: asked.ask,
      kind: 'number',
      value,
      tolerance: 0.01,
      answer: showQueueNumber(value),
      hint: 'ρ = λ/μ. L = ρ/(1 − ρ), Lq = ρ²/(1 − ρ), W = 1/(μ − λ), Wq = λ/(μ(μ − λ)). The times come out in hours.',
      working: [show('rho') + '.', show(kind) + (isTime ? ` hours = ${showQueueNumber(value)} minutes.` : '.')],
    };
  },
  exthash(r) {
    for (;;) {
      const keys: number[] = [];
      const count = int(r, 5, 8);
      while (keys.length < count) {
        const k = int(r, 0, 31);
        if (!keys.includes(k)) keys.push(k);
      }
      const out = extendibleHash(keys, 2).result;
      if (!out || out.final.globalDepth > 4) continue;
      const kind = pick(r, ['depth', 'buckets'] as const);
      const value = kind === 'depth' ? out.final.globalDepth : out.final.buckets.length;
      return {
        prompt: [
          `The keys ${keys.join(', ')} are inserted in this order into an empty extendible hash file. Each bucket holds 2 keys, the directory uses the last (least significant) bits of the key in binary, and the file starts as one bucket with global depth 0.`,
          kind === 'depth' ? 'What is the global depth after the last insert?' : 'How many buckets are there after the last insert?',
        ],
        ask: kind === 'depth' ? 'Global depth' : 'Number of buckets',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: 'A full bucket splits. If its local depth equals the global depth, the directory doubles first. Every split adds one bucket.',
        working: [out.countLine, out.final.summary + '.'],
      };
    }
  },
  dsu(r) {
    const n = int(r, 6, 9);
    const ops: DsuOp[] = [];
    const count = int(r, 4, 7);
    while (ops.length < count) {
      const a = int(r, 0, n - 1);
      const b = int(r, 0, n - 1);
      if (a !== b) ops.push({ kind: 'union', a, b });
    }
    const out = runDsu(n, ops, { byRank: true, compress: true }).result!;
    const wasted = out.steps.filter((s) => s.lines.some((l) => l.includes('already in the same set'))).length;
    return {
      prompt: [
        `A disjoint-set (union-find) structure starts with ${n} separate elements, 0 to ${n - 1}. These unions are done in order: ${out.steps.map((s) => s.text).join(', ')}.`,
        'How many sets are there at the end?',
      ],
      ask: 'Number of sets',
      kind: 'number',
      value: out.groups.length,
      tolerance: 0,
      answer: String(out.groups.length),
      hint: 'Every union of two elements in different sets removes one set. A union of two elements already in the same set changes nothing.',
      working: [
        `${count} unions, of which ${wasted} join${wasted === 1 ? 's' : ''} elements already in the same set: ${n} − ${count - wasted} = ${out.groups.length} sets.`,
        out.countLine.split('. The tallest')[0] + '.',
      ],
    };
  },
  opamp(r) {
    const kind = pick(r, ['inverting', 'noninverting', 'summing'] as const);
    const r1 = pick(r, [1, 2, 5, 10] as const);
    const rf = r1 * int(r, 2, 10);
    const volts = () => (int(r, 1, 10) / 10) * (r() < 0.3 ? -1 : 1);
    const [v1, v2] = [volts(), volts()];
    const r2 = r1 * pick(r, [1, 2] as const);
    const out = solveOpamp(kind, { r1: String(r1), rf: String(rf), v1: String(v1), r2: String(r2), v2: String(v2) }, '1000').result!;
    const circuit =
      kind === 'inverting'
        ? `An ideal op-amp is connected as an inverting amplifier with input resistor R1 = ${r1} kΩ and feedback resistor Rf = ${rf} kΩ. The input is ${showVolts(v1)} V.`
        : kind === 'noninverting'
          ? `An ideal op-amp is connected as a non-inverting amplifier: Rf = ${rf} kΩ from the output to the inverting input and R1 = ${r1} kΩ from the inverting input to ground. The input is ${showVolts(v1)} V.`
          : `An ideal op-amp is connected as an inverting summing amplifier with feedback resistor Rf = ${rf} kΩ. Input V1 = ${showVolts(v1)} V comes through R1 = ${r1} kΩ and V2 = ${showVolts(v2)} V through R2 = ${r2} kΩ.`;
    return {
      prompt: [circuit, 'What is the output voltage, in volts? (Assume the supply is large enough that it does not saturate.)'],
      ask: 'Output voltage (V)',
      kind: 'number',
      value: out.ideal,
      tolerance: 0.011,
      answer: showVolts(out.ideal),
      hint: kind === 'inverting' ? 'Gain = −Rf/R1. Mind the sign.' : kind === 'noninverting' ? 'Gain = 1 + Rf/R1.' : 'Vout = −Rf(V1/R1 + V2/R2).',
      working: out.lines.slice(0, 2),
    };
  },
  torsion(r) {
    for (;;) {
      const outer = pick(r, [20, 25, 30, 40, 50, 60, 80] as const);
      const torque = 50 * int(r, 2, 60);
      const length = pick(r, [1, 1.5, 2, 3] as const);
      const out = solveTorsion({ shape: 'solid', outer, inner: 0, length, modulus: 80, drive: 'torque', torque, power: 0, speed: 0 });
      if (out.tauMax < 10 || out.tauMax > 150) continue;
      const stress = r() < 0.6;
      const value = stress ? out.tauMax : out.thetaDeg;
      const find = (id: string) => out.lines.find((l) => l.id === id)!.text + '.';
      return {
        prompt: [
          `A solid round steel shaft of diameter ${outer} mm and length ${length} m carries a torque of ${torque} N·m. Take G = 80 GPa.`,
          stress ? 'What is the largest shear stress in the shaft, in MPa?' : 'What is the angle of twist over its length, in degrees?',
        ],
        ask: stress ? 'Largest shear stress (MPa)' : 'Angle of twist (degrees)',
        kind: 'number',
        value,
        tolerance: Math.max(0.011, value * 0.006),
        answer: String(Number(value.toFixed(2))),
        hint: stress ? 'J = πD⁴/32 and τmax = T(D/2)/J, which is 16T/(πD³) for a solid shaft. Work in N and mm to get MPa.' : 'θ = TL/(GJ) in radians, with J = πD⁴/32. Work in N and mm (G = 80,000 N/mm²), then multiply by 180/π.',
        working: stress ? [find('j'), find('tau')] : [find('j'), find('theta')],
      };
    }
  },
  heat(r) {
    const area = pick(r, [1, 2, 5, 10] as const);
    const brick = { name: 'brick', thickness: pick(r, [100, 150, 200, 250] as const), k: pick(r, [0.5, 0.7, 0.8, 1.2] as const) };
    const foam = { name: 'insulation', thickness: pick(r, [20, 40, 50, 80] as const), k: pick(r, [0.04, 0.05, 0.1] as const) };
    const hot = int(r, 18, 40);
    const cold = int(r, -10, 10);
    const out = solveWall({ area, hot, cold, layers: [brick, foam], h1: 0, h2: 0 });
    const askQ = r() < 0.6;
    const value = askQ ? out.q : out.rows[0]!.after;
    const minus = (x: number) => String(x).replace('-', '−');
    return {
      prompt: [
        `A wall of area ${area} m² has ${brick.thickness} mm of brick (k = ${brick.k} W/m·K) and ${foam.thickness} mm of insulation (k = ${foam.k} W/m·K). The brick surface is at ${hot} °C and the insulation surface at ${minus(cold)} °C.`,
        askQ ? 'What is the steady rate of heat flow through the wall, in watts?' : 'What is the temperature where the brick meets the insulation, in °C?',
      ],
      ask: askQ ? 'Heat flow rate (W)' : 'Interface temperature (°C)',
      kind: 'number',
      value,
      tolerance: Math.max(0.011, Math.abs(value) * 0.006),
      answer: String(Number(value.toFixed(2))),
      hint: askQ ? 'Each layer has R = L/(kA), with L in metres. The resistances add, and Q = (T₁ − T₂)/R.' : 'Find Q = (T₁ − T₂)/(R₁ + R₂) first. The drop across the brick is Q × R₁.',
      working: [
        ...out.rows.map((x) => `${x.name}: R = ${x.formula} = ${Number(x.r.toPrecision(5))} K/W.`),
        out.totalLine + '.',
        out.qLine + '.',
        ...(askQ ? [] : [`Drop across the brick = Q × R₁ = ${Number(out.rows[0]!.drop.toFixed(2))} °C, so the interface is at ${minus(Number(value.toFixed(2)))} °C.`]),
      ],
    };
  },
  fenwick(r) {
    const values = Array.from({ length: 8 }, () => int(r, -5, 12));
    const out = runFenwick(values, []);
    const cell = out.cells[pick(r, [2, 4, 6, 8] as const) - 1]!;
    const minus = (x: number) => String(x).replace('-', '−');
    return {
      prompt: [`A Fenwick tree (binary indexed tree) is built over the array [${values.map(minus).join(', ')}], with positions starting at 1.`, `What value is stored in tree[${cell.i}]?`],
      ask: `tree[${cell.i}]`,
      kind: 'number',
      value: cell.value,
      tolerance: 0,
      answer: String(cell.value),
      hint: 'tree[i] is the sum of the last lowbit(i) elements ending at position i, where lowbit(i) is the lowest set bit of i.',
      working: [
        `${cell.i} is ${cell.binary} in binary, so lowbit(${cell.i}) = ${cell.lowbit}: the cell covers positions ${cell.from} to ${cell.to}.`,
        `tree[${cell.i}] = ${values.slice(cell.from - 1, cell.to).map(minus).join(' + ')} = ${minus(cell.value)}.`,
      ],
    };
  },
  second(r) {
    const wn = pick(r, [2, 3, 4, 5, 10] as const);
    const zeta = pick(r, [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8] as const);
    const a = Number((2 * zeta * wn).toFixed(4));
    const b = wn * wn;
    const out = solveSecond({ zeta, wn, gain: 1, from: [] });
    const kind = pick(r, ['zeta', 'mp', 'tp', 'ts2'] as const);
    const got = (id: string) => out.lines.find((l) => l.id === id)!;
    const value = kind === 'zeta' ? zeta : got(kind).value;
    const asked = {
      zeta: { line: 'What is the damping ratio ζ?', ask: 'Damping ratio ζ' },
      mp: { line: 'What is the maximum overshoot of its unit-step response, in percent?', ask: 'Maximum overshoot (%)' },
      tp: { line: 'What is the peak time of its unit-step response, in seconds?', ask: 'Peak time (s)' },
      ts2: { line: 'What is the 2% settling time of its unit-step response, in seconds? Use ts = 4/(ζωn).', ask: 'Settling time, 2% (s)' },
    }[kind];
    const start = [`ωn² = ${b}, so ωn = ${wn} rad/s.`, `2ζωn = ${a}, so ζ = ${a}/(2 × ${wn}) = ${zeta}.`];
    const show = (id: string) => `${got(id).name} = ${got(id).formula} = ${got(id).text}.`;
    return {
      prompt: [`A system has the transfer function G(s) = ${b} / (s² + ${a}s + ${b}).`, asked.line],
      ask: asked.ask,
      kind: 'number',
      value,
      tolerance: Math.max(0.006, value * 0.006),
      answer: String(Number(value.toFixed(3))),
      hint: 'Compare the denominator with s² + 2ζωn·s + ωn². Then ωd = ωn√(1 − ζ²), tp = π/ωd, Mp = e^(−ζπ/√(1 − ζ²)) and ts = 4/(ζωn).',
      working: kind === 'zeta' ? start : kind === 'tp' ? [...start, show('wd'), show('tp')] : [...start, show(kind)],
    };
  },
  cpm(r) {
    const d = Array.from({ length: 6 }, () => int(r, 1, 9));
    const text = `A ${d[0]}\nB ${d[1]}\nC ${d[2]} A\nD ${d[3]} A\nE ${d[4]} B C\nF ${d[5]} D E`;
    const out = solveCpm(parseActivities(text).activities!).result!;
    const kind = pick(r, ['duration', 'float', 'float'] as const);
    const act = out.activities[int(r, 1, 4)]!;
    const value = kind === 'duration' ? out.duration : act.totalFloat;
    const table = ['A: ' + d[0] + ' days, no predecessor', 'B: ' + d[1] + ' days, no predecessor', 'C: ' + d[2] + ' days, after A', 'D: ' + d[3] + ' days, after A', 'E: ' + d[4] + ' days, after B and C', 'F: ' + d[5] + ' days, after D and E'];
    return {
      prompt: ['A project has six activities:', ...table, kind === 'duration' ? 'What is the shortest time in which the whole project can finish, in days?' : `What is the total float of activity ${act.id}, in days?`],
      ask: kind === 'duration' ? 'Project duration (days)' : `Total float of ${act.id} (days)`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Forward pass: earliest start = largest earliest finish of the activities before it. Backward pass: latest finish = smallest latest start of the activities after it. Float = latest start − earliest start.',
      working:
        kind === 'duration'
          ? [`Earliest finish times: ${out.activities.map((a) => `${a.id} = ${showTime(a.ef)}`).join(', ')}.`, out.pathLine]
          : [
              `Forward pass: ${act.id} can start at ${showTime(act.es)} and finish at ${showTime(act.ef)}. The project takes ${showTime(out.duration)} days.`,
              `Backward pass: ${act.id} must finish by ${showTime(act.lf)}, so its latest start is ${showTime(act.lf)} − ${showTime(act.duration)} = ${showTime(act.ls)}.`,
              `Total float = LS − ES = ${showTime(act.ls)} − ${showTime(act.es)} = ${showTime(act.totalFloat)}${act.critical ? ', so it is on the critical path' : ''}.`,
            ],
    };
  },
  cocomo(r) {
    const kloc = pick(r, [8, 10, 20, 32, 50, 64, 100, 200] as const);
    const m = pick(r, COCOMO_MODES);
    const out = cocomo(kloc, m.id);
    const kind = pick(r, ['effort', 'time'] as const);
    const value = kind === 'effort' ? out.effort : out.time;
    return {
      prompt: [
        `A ${m.label.toLowerCase()} software project is estimated at ${kloc} KLOC. Use basic COCOMO with a = ${m.a}, b = ${m.b}, c = ${m.c}, d = ${m.d}.`,
        kind === 'effort' ? 'What is the effort in person-months?' : 'What is the development time in months?',
      ],
      ask: kind === 'effort' ? 'Effort (person-months)' : 'Development time (months)',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, value * 0.01),
      answer: String(Number(value.toFixed(2))),
      hint: 'Effort E = a × KLOC^b person-months, then development time D = c × E^d months.',
      working: kind === 'effort' ? [out.lines[0]!.text + '.'] : [out.lines[0]!.text + '.', out.lines[1]!.text + '.'],
    };
  },
  cyclomatic(r) {
    const kind = pick(r, ['edges', 'decisions', 'regions'] as const);
    const value = int(r, 2, 9);
    const n = int(r, 6, 14);
    const e = value + n - 2;
    const given = {
      edges: { line: `The control-flow graph of a function is one connected graph with ${e} edges and ${n} nodes.`, work: `V(G) = E − N + 2 = ${e} − ${n} + 2 = ${value}.` },
      decisions: { line: `A function with one entry and one exit has ${value - 1} decision point${value === 2 ? '' : 's'}, each a simple two-way test (if, while or for).`, work: `V(G) = decisions + 1 = ${value - 1} + 1 = ${value}.` },
      regions: { line: `Drawn without crossing edges, the control-flow graph of a function has ${value - 1} enclosed region${value === 2 ? '' : 's'}.`, work: `V(G) = number of regions, counting the outside = ${value - 1} + 1 = ${value}.` },
    }[kind];
    return {
      prompt: [given.line, 'What is its cyclomatic complexity V(G)?'],
      ask: 'V(G)',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Three ways to the same number: E − N + 2, decisions + 1, or the number of regions including the outside one.',
      working: [given.work, `So a basis-path test set needs at most ${value} test cases.`],
    };
  },
  raid(r) {
    const disks = pick(r, [4, 5, 6, 8, 10, 12] as const);
    const size = pick(r, [250, 500, 1000, 2000, 4000] as const);
    const level = pick(r, RAID_LEVELS.filter((l) => !raidProblem(l.id, disks)));
    const out = solveRaid(level.id, disks, size).result!;
    const kind = pick(r, ['usable', 'usable', 'efficiency'] as const);
    const value = kind === 'usable' ? out.usable : out.efficiency;
    return {
      prompt: [`A ${level.label} array is built from ${disks} disks of ${size} GB each.`, kind === 'usable' ? 'What is its usable capacity in GB?' : 'What is its storage efficiency (usable capacity as a percentage of raw capacity)?'],
      ask: kind === 'usable' ? 'Usable capacity (GB)' : 'Storage efficiency (%)',
      kind: 'number',
      value,
      tolerance: kind === 'usable' ? 0 : 0.06,
      answer: String(Number(value.toFixed(2))),
      hint: 'RAID 0 uses every disk for data, RAID 1 keeps one disk of data, RAID 5 gives up one disk to parity, RAID 6 gives up two, and RAID 10 gives up half.',
      working: kind === 'usable' ? [level.about, out.lines[0]!.text + '.'] : [level.about, out.lines[0]!.text + '.', `Raw capacity = ${disks} × ${size} = ${out.raw} GB.`, out.lines[1]!.text + '.'],
    };
  },
  trie(r) {
    const pools = [
      ['car', 'card', 'care', 'cart', 'cat', 'cab', 'do', 'dog', 'dot'],
      ['tea', 'team', 'ten', 'tree', 'trie', 'trip', 'try', 'to'],
      ['in', 'inn', 'int', 'into', 'is', 'it', 'if', 'ice'],
      ['bat', 'bath', 'bad', 'ban', 'band', 'be', 'bed', 'bee'],
    ] as const;
    const pool = [...pick(r, pools)];
    const words: string[] = [];
    const count = int(r, 4, 5);
    while (words.length < count) words.push(pool.splice(int(r, 0, pool.length - 1), 1)[0]!);
    const out = buildTrie(words);
    return {
      prompt: [`These words are inserted into an empty trie, in this order: ${words.join(', ')}.`, 'How many nodes does the trie have, not counting the root?'],
      ask: 'Nodes (without the root)',
      kind: 'number',
      value: out.nodes,
      tolerance: 0,
      answer: String(out.nodes),
      hint: 'There is one node for every distinct prefix. Insert the words one at a time and count only the letters that need a new node.',
      working: [...out.inserts.map((i) => i.line), `Total: ${out.inserts.map((i) => i.created).join(' + ')} = ${out.nodes} nodes.`],
    };
  },
  threephase(r) {
    const connection = pick(r, ['star', 'delta'] as const);
    const vl = pick(r, [208, 230, 400, 415, 440] as const);
    const [res, reac] = pick(r, [[3, 4], [4, 3], [6, 8], [8, 6], [12, 16], [16, 12], [5, 12], [12, 5]] as const);
    const out = solveThreePhase({ connection, vl, r: res, x: reac });
    const kind = pick(r, ['il', 'p', 'iph'] as const);
    const value = kind === 'il' ? out.il : kind === 'iph' ? out.iph : out.p / 1000;
    const asked = {
      il: { line: 'What is the line current, in amperes?', ask: 'Line current (A)' },
      iph: { line: 'What is the current in each phase of the load, in amperes?', ask: 'Phase current (A)' },
      p: { line: 'What is the total real power taken by the load, in kilowatts?', ask: 'Total power (kW)' },
    }[kind];
    const text = (id: string) => out.lines.find((l) => l.id === id)!.text + '.';
    return {
      prompt: [`Three equal impedances of ${res} + j${reac} Ω are connected in ${connection} across a ${vl} V, three-phase supply.`, asked.line],
      ask: asked.ask,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, value * 0.006),
      answer: showAc(value).replace('−', '-'),
      hint: 'Star: Vph = VL/√3 and IL = Iph. Delta: Vph = VL and IL = √3 × Iph. Then P = √3 × VL × IL × cos φ with cos φ = R/|Z|.',
      working: kind === 'iph' ? [text('z'), text('vph'), text('iph')] : kind === 'il' ? [text('z'), text('vph'), text('iph'), text('il')] : [text('z'), text('vph'), text('iph'), text('il'), text('pf'), text('p')],
    };
  },
  transport(r) {
    // Six different costs, so that the least-cost method never meets a tie.
    const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const costs = [0, 1].map(() => [0, 1, 2].map(() => pool.splice(int(r, 0, pool.length - 1), 1)[0]!));
    const demand = [int(r, 2, 8) * 5, int(r, 2, 8) * 5, int(r, 2, 8) * 5];
    const total = demand[0]! + demand[1]! + demand[2]!;
    const first = int(r, 2, total / 5 - 2) * 5;
    const supply = [first, total - first];
    const method = pick(r, ['nwcr', 'leastcost'] as const);
    const out = solveTransport({ costs, supply, demand }, method);
    return {
      prompt: [
        'A transportation problem has two sources and three destinations.',
        `Costs from S1: ${costs[0]!.join(', ')}. Costs from S2: ${costs[1]!.join(', ')}.`,
        `Supply: S1 = ${supply[0]}, S2 = ${supply[1]}. Demand: D1 = ${demand[0]}, D2 = ${demand[1]}, D3 = ${demand[2]}.`,
        method === 'nwcr' ? 'What is the total cost of the starting solution given by the north-west corner rule?' : 'What is the total cost of the starting solution given by the least-cost method?',
      ],
      ask: 'Total cost',
      kind: 'number',
      value: out.total,
      tolerance: 0,
      answer: String(out.total),
      hint: method === 'nwcr' ? 'Start in the top-left cell and send as much as possible; move right when a source still has stock, down when it is used up.' : 'Always send as much as possible through the cheapest cell that is still open, then cross out the source or destination that is finished.',
      working: [...out.steps, out.costLine + '.'],
    };
  },
  projectile(r) {
    const speed = pick(r, [10, 20, 30, 40, 50] as const);
    const angle = pick(r, [30, 45, 60] as const);
    const out = solveProjectile({ speed, angle, height: 0, g: 10 });
    const kind = pick(r, ['time', 'hmax', 'range'] as const);
    const value = kind === 'time' ? out.time : kind === 'hmax' ? out.hMax : out.range;
    const asked = {
      time: { line: 'What is its time of flight, in seconds?', ask: 'Time of flight (s)' },
      hmax: { line: 'What is the greatest height it reaches, in metres?', ask: 'Greatest height (m)' },
      range: { line: 'What is its horizontal range, in metres?', ask: 'Range (m)' },
    }[kind];
    const text = (id: string) => out.lines.find((l) => l.id === id)!.text + '.';
    return {
      prompt: [`A ball is thrown from level ground at ${speed} m/s, ${angle}° above the horizontal. Take g = 10 m/s² and ignore air resistance.`, asked.line],
      ask: asked.ask,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, value * 0.006),
      answer: showSi(value),
      hint: 'Split the velocity: ux = u cos θ and uy = u sin θ. Then T = 2uy/g, H = uy²/(2g) and R = ux × T.',
      working: kind === 'hmax' ? [text('uy'), text('hmax')] : kind === 'time' ? [text('uy'), text('time')] : [text('ux'), text('uy'), text('time'), text('range')],
    };
  },
  cpuperf(r) {
    const mixes = [
      [50, 30, 20],
      [60, 30, 10],
      [40, 40, 20],
      [70, 20, 10],
      [50, 25, 25],
    ] as const;
    const shares = pick(r, mixes);
    const names = ['ALU', 'Load and store', 'Branch'];
    const classes = shares.map((percent, i) => ({ name: names[i]!, percent, cpi: i === 0 ? int(r, 1, 2) : int(r, 2, 5) }));
    const ghz = pick(r, [1, 2, 2.5, 4] as const);
    const millions = pick(r, [200, 500, 1000, 2000] as const);
    const out = solvePerf({ classes, ghz, millions });
    const kind = pick(r, ['cpi', 'time', 'mips'] as const);
    const value = kind === 'cpi' ? out.cpi : kind === 'time' ? out.time : out.mips;
    const asked = {
      cpi: { line: 'What is the average CPI?', ask: 'Average CPI' },
      time: { line: `How long does a program of ${millions} million instructions take, in seconds?`, ask: 'CPU time (s)' },
      mips: { line: 'What is its MIPS rating?', ask: 'MIPS rating' },
    }[kind];
    return {
      prompt: [`A ${ghz} GHz processor runs a program whose instructions are ${classes.map((c) => `${c.percent}% ${c.name} (CPI ${c.cpi})`).join(', ')}.`, asked.line],
      ask: asked.ask,
      kind: 'number',
      value,
      tolerance: Math.max(0.001, value * 0.006),
      answer: showPerf(value),
      hint: 'Average CPI = Σ (share × CPI). CPU time = instructions × CPI ÷ clock rate. MIPS = clock rate in MHz ÷ CPI.',
      working: kind === 'cpi' ? [out.cpiLine + '.'] : kind === 'time' ? [out.cpiLine + '.', out.cycleLine + '.', out.timeLine + '.'] : [out.cpiLine + '.', out.mipsLine + '.'],
    };
  },
  dbindex(r) {
    const blockSize = pick(r, [512, 1024, 2048, 4096] as const);
    const recordSize = pick(r, [50, 64, 100, 128, 200] as const);
    const records = pick(r, [10000, 20000, 50000, 100000, 500000] as const);
    const keySize = pick(r, [4, 8, 10, 12] as const);
    const pointerSize = pick(r, [4, 6, 8] as const);
    const kind = pick(r, ['blocks', 'first', 'levels'] as const);
    const out = solveIndex({ records, recordSize, blockSize, keySize, pointerSize, kind: kind === 'levels' ? 'secondary' : 'primary' });
    const value = kind === 'blocks' ? out.blocks : kind === 'first' ? out.levels[0]! : out.levels.length;
    const file = `A file has ${records.toLocaleString('en-US')} fixed-length records of ${recordSize} bytes, stored unspanned in blocks of ${blockSize} bytes.`;
    const index = `An index entry holds a ${keySize}-byte key and a ${pointerSize}-byte block pointer.`;
    const asked = {
      blocks: { lines: [file, 'How many blocks does the file need?'], ask: 'Data blocks' },
      first: { lines: [file, index, 'How many blocks does a primary (sparse) index on the file need?'], ask: 'Index blocks' },
      levels: { lines: [file, index, 'How many levels does a multilevel index have if its first level is a dense secondary index on a key field?'], ask: 'Index levels' },
    }[kind];
    const lines = (ids: string[]) => out.indexLines.filter((l) => ids.includes(l.id)).map((l) => l.text + (l.text.endsWith('.') ? '' : '.'));
    const fileWork = out.fileLines.slice(0, 2).map((l) => l.text + '.');
    return {
      prompt: asked.lines,
      ask: asked.ask,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Blocking factor = ⌊block size/record size⌋. A sparse index has one entry per data block, a dense one has one per record. Each index level needs ⌈entries/fan-out⌉ blocks.',
      working: kind === 'blocks' ? fileWork : kind === 'first' ? [...fileWork, ...lines(['entry', 'fanout', 'entries', 'first'])] : [...lines(['entry', 'fanout', 'entries', 'first', 'levels'])],
    };
  },
  aloha(r) {
    const kind = pick(r, ['pure', 'slotted'] as const);
    const kbps = pick(r, [100, 200, 500] as const);
    const frameBits = pick(r, [100, 200, 1000] as const);
    const g = pick(r, [0.25, 0.5, 1, 2] as const);
    const framesPerSecond = (g * kbps * 1000) / frameBits;
    const out = solveAloha({ kind, framesPerSecond, frameBits, kbps });
    const value = out.s * 100;
    return {
      prompt: [
        `Stations on a ${kind} ALOHA channel of ${kbps} kbps send ${frameBits}-bit frames. Together they generate ${framesPerSecond} frames per second.`,
        'What is the throughput S, as a percentage?',
      ],
      ask: 'Throughput S (%)',
      kind: 'number',
      value,
      tolerance: 0.06,
      answer: showMac(value),
      hint: 'Find the frame time, then G = frames per second × frame time. Pure ALOHA: S = G·e^(−2G). Slotted ALOHA: S = G·e^(−G).',
      working: [out.lines[0]!.text + '.', out.lines[1]!.text + '.', out.lines[3]!.text + '.'],
    };
  },
  csmacd(r) {
    const mbps = pick(r, [10, 100, 1000] as const);
    const metres = pick(r, [200, 500, 1000, 2000, 2500] as const);
    const out = solveCsma({ mbps, metres, speed: 2e8, frameBits: 12000 });
    return {
      prompt: [`A CSMA/CD network runs at ${mbps} Mbps. Its two farthest stations are ${metres} m apart and the signal travels at 2 × 10⁸ m/s.`, 'What is the minimum frame size, in bits?'],
      ask: 'Minimum frame size (bits)',
      kind: 'number',
      value: out.minBits,
      tolerance: 0.5,
      answer: String(out.minBits),
      hint: 'The frame must last at least the round-trip time: minimum frame = 2 × Tp × bit rate, with Tp = distance/speed.',
      working: [out.lines[0]!.text + '.', out.lines[1]!.text, out.lines[2]!.text + '.'],
    };
  },
  flags(r) {
    const op = pick(r, ['add', 'sub'] as const);
    const a = int(r, -128, 127);
    const b = int(r, -128, 127);
    const out = solveFlags(8, op, a < 0 ? a + 256 : a, b < 0 ? b + 256 : b);
    const kind = pick(r, ['v', 'c', 'read'] as const);
    const show = (x: number) => (x < 0 ? `−${-x}` : String(x));
    const value = kind === 'v' ? out.v : kind === 'c' ? out.c : toSigned(out.result, 8);
    const asked = {
      v: { line: 'What is the overflow flag V afterwards (0 or 1)?', ask: 'Overflow flag V' },
      c: { line: `What is the carry flag C afterwards (0 or 1)?${op === 'sub' ? ' Take C = 1 to mean that no borrow was needed.' : ''}`, ask: 'Carry flag C' },
      read: { line: 'What does the 8-bit result read as a signed (two’s complement) decimal number?', ask: 'Result as a signed number' },
    }[kind];
    return {
      prompt: [`An 8-bit adder computes ${show(a)} ${op === 'add' ? '+' : '−'} (${show(b)}), with both numbers in two's complement.`, asked.line],
      ask: asked.ask,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Write both numbers in 8 bits. For subtraction add NOT B and 1. C is the carry out of the top bit; V is 1 when the carries into and out of the top bit differ.',
      working: [...out.operandLines.map((l) => (l.endsWith('.') ? l : l + '.')), kind === 'c' ? out.flagLines[0]!.text : kind === 'v' ? out.flagLines[1]!.text : out.signedLine],
    };
  },
  linecode(r) {
    const scheme = pick(r, ['nrzi', 'manchester', 'diffman'] as const);
    let bits = '';
    for (let i = 0; i < 6; i++) bits += r() < 0.5 ? '0' : '1';
    const info = LINE_SCHEMES.find((s) => s.id === scheme)!;
    const out = encodeLine(scheme, bits);
    return {
      prompt: [
        `The bits ${bits} are sent in ${info.name} code.`,
        `${info.rule}${info.start ? ` ${info.start}` : ''}`,
        'Write the signal as H (high) and L (low), two letters per bit: one for each half of the bit time.',
      ],
      ask: 'Signal (H and L, two letters per bit)',
      kind: 'text',
      answer: out.signal,
      hint: 'Take the bits one at a time and keep track of the level the line was left at. Write two letters for every bit, even when the level does not change in the middle.',
      working: out.cells.map((c, i) => `Bit ${i + 1} is ${c.bit}: ${c.why}, so ${c.first}${c.second}.`),
    };
  },
  bitstuff(r) {
    let bits = '';
    let out = stuffBits(bits);
    for (let tries = 0; tries < 50 && out.positions.length === 0; tries++) {
      const length = int(r, 12, 18);
      bits = '';
      for (let i = 0; i < length; i++) bits += r() < 0.78 ? '1' : '0';
      out = stuffBits(bits);
    }
    if (out.positions.length === 0) {
      bits = '0111110111111';
      out = stuffBits(bits);
    }
    const send = r() < 0.5;
    const k = out.positions.length;
    return {
      prompt: send
        ? [`A sender that uses HDLC bit stuffing has these data bits to send: ${bits}`, 'Write the bit stream after stuffing, without the flags.']
        : [`A receiver that uses HDLC bit stuffing gets these bits between two flags: ${out.stuffed}`, 'Write the original data bits.'],
      ask: send ? 'Stuffed bit stream' : 'Original data bits',
      kind: 'text',
      answer: send ? out.stuffed : bits,
      hint: send ? 'After every five 1s in a row insert a 0, whatever the next bit is, and start counting again.' : 'After every five 1s in a row the next bit is a stuffed 0: remove it and start counting again.',
      working: [
        `${send ? 'Stuffed' : 'Received'} stream with the stuffed bits in brackets: ${out.marked}`,
        send ? out.lines[0]! : `The 0 after each run of five 1s is removed: ${k} bit${k === 1 ? '' : 's'}.`,
        send ? out.lines[1]! : `That leaves ${bits.length} data bits: ${bits}`,
      ],
    };
  },
  bjt(r) {
    const make = (): BjtInput => {
      const bias = pick(r, ['fixed', 'emitter', 'divider'] as const);
      const common = { bias, vcc: pick(r, [9, 12, 15, 18, 20] as const), beta: pick(r, [50, 80, 100, 120, 150] as const), vbe: 0.7 };
      if (bias === 'fixed') return { ...common, rb: pick(r, [220, 330, 470, 560, 680] as const), r1: 0, r2: 0, rc: pick(r, [1, 1.5, 2.2] as const), re: 0 };
      if (bias === 'emitter') return { ...common, rb: pick(r, [330, 470, 560] as const), r1: 0, r2: 0, rc: pick(r, [1, 2, 2.2] as const), re: pick(r, [0.47, 1] as const) };
      return { ...common, rb: 0, r1: pick(r, [39, 47, 56, 68] as const), r2: pick(r, [6.8, 8.2, 10] as const), rc: pick(r, [2.2, 3.3, 4.7] as const), re: pick(r, [0.68, 1] as const) };
    };
    let input = make();
    let out = solveBjt(input);
    for (let tries = 0; tries < 40 && out.region !== 'active'; tries++) {
      input = make();
      out = solveBjt(input);
    }
    if (out.region !== 'active') {
      input = { bias: 'fixed', vcc: 12, beta: 50, vbe: 0.7, rb: 240, r1: 0, r2: 0, rc: 2.2, re: 0 };
      out = solveBjt(input);
    }
    const what = pick(r, ['ic', 'vce'] as const);
    const value = Number((what === 'ic' ? out.ic : out.vce).toPrecision(4));
    const circuit =
      input.bias === 'fixed'
        ? `A fixed-bias npn transistor circuit has VCC = ${input.vcc} V, RB = ${input.rb} kΩ from VCC to the base and RC = ${input.rc} kΩ, with the emitter grounded.`
        : input.bias === 'emitter'
          ? `An emitter-bias npn transistor circuit has VCC = ${input.vcc} V, RB = ${input.rb} kΩ from VCC to the base, RC = ${input.rc} kΩ and RE = ${input.re} kΩ.`
          : `A voltage-divider bias npn transistor circuit has VCC = ${input.vcc} V, R1 = ${input.r1} kΩ (VCC to base), R2 = ${input.r2} kΩ (base to ground), RC = ${input.rc} kΩ and RE = ${input.re} kΩ.`;
    return {
      prompt: [
        circuit,
        `β = ${input.beta} and VBE = 0.7 V.${input.bias === 'divider' ? ' Use the exact (Thevenin) method.' : ''}${input.bias === 'fixed' ? '' : ' Take IE = (β + 1)IB.'}`,
        what === 'ic' ? 'What is the collector current IC, in mA?' : 'What is the collector-emitter voltage VCE, in volts?',
      ],
      ask: what === 'ic' ? 'IC (mA)' : 'VCE (V)',
      kind: 'number',
      value,
      tolerance: what === 'ic' ? 0.02 : 0.05,
      answer: showBjt(value),
      hint:
        input.bias === 'divider'
          ? 'Replace the divider by VTH = VCC·R2/(R1 + R2) and RTH = R1 ∥ R2. Then IB = (VTH − VBE)/(RTH + (β + 1)RE), IC = βIB and VCE = VCC − IC·RC − IE·RE.'
          : input.bias === 'emitter'
            ? 'Base loop: IB = (VCC − VBE)/(RB + (β + 1)RE). Then IC = βIB and VCE = VCC − IC·RC − IE·RE.'
            : 'Base loop: IB = (VCC − VBE)/RB. Then IC = βIB and VCE = VCC − IC·RC.',
      working: (what === 'ic' ? out.lines.slice(0, out.lines.findIndex((l) => l.id === 'ic') + 1) : out.lines).map((l) => l.text + '.'),
    };
  },
  fp(r) {
    const counts = { ei: int(r, 10, 40), eo: int(r, 10, 40), eq: int(r, 5, 25), ilf: int(r, 2, 10), eif: int(r, 1, 5) };
    const sum = int(r, 20, 60);
    const out = solveFp({ ei: [0, counts.ei, 0], eo: [0, counts.eo, 0], eq: [0, counts.eq, 0], ilf: [0, counts.ilf, 0], eif: [0, counts.eif, 0] }, sum);
    const what = pick(r, ['fp', 'fp', 'ufp'] as const);
    const value = what === 'fp' ? out.fp : out.ufp;
    return {
      prompt: [
        `A system has ${counts.ei} external inputs, ${counts.eo} external outputs, ${counts.eq} external inquiries, ${counts.ilf} internal logical files and ${counts.eif} external interface files, all of average complexity.`,
        'The average weights are 4, 5, 4, 10 and 7 in that order.',
        what === 'fp' ? `The 14 general system characteristics have ratings that add up to ${sum}. How many function points is the system?` : 'What is the unadjusted function point count (UFP)?',
      ],
      ask: what === 'fp' ? 'Function points' : 'Unadjusted function points',
      kind: 'number',
      value,
      tolerance: what === 'fp' ? 0.01 : 0,
      answer: showFp(value),
      hint: what === 'fp' ? 'Multiply each count by its weight and add to get UFP. Then FP = UFP × (0.65 + 0.01 × the total of the ratings).' : 'Multiply each count by its weight and add.',
      working: [...out.rows.map((x) => `${x.name}: ${x.working}.`), ...out.lines.slice(0, what === 'fp' ? 3 : 1).map((l) => l.text + '.')],
    };
  },
  axial(r) {
    const force = pick(r, [10, 20, 25, 40, 50, 60, 80] as const);
    const modulus = pick(r, [70, 100, 200, 210] as const);
    const count = int(r, 1, 2);
    const segments = Array.from({ length: count }, () => ({ length: pick(r, [200, 250, 300, 400, 500] as const), diameter: pick(r, [10, 12, 16, 20, 25, 30] as const) }));
    if (count === 2 && segments[0]!.diameter === segments[1]!.diameter) segments[1]!.diameter = segments[0]!.diameter === 20 ? 25 : 20;
    const out = solveAxial({ force, modulus, segments });
    const what = pick(r, ['change', 'stress'] as const);
    const value = Number((what === 'change' ? out.total : out.maxStress).toPrecision(4));
    const bar =
      count === 1
        ? `A round bar ${segments[0]!.length} mm long and ${segments[0]!.diameter} mm in diameter carries an axial tensile force of ${force} kN.`
        : `A stepped round bar has two segments in series: ${segments[0]!.length} mm long and ${segments[0]!.diameter} mm in diameter, then ${segments[1]!.length} mm long and ${segments[1]!.diameter} mm in diameter. It carries an axial tensile force of ${force} kN.`;
    return {
      prompt: [bar, `E = ${modulus} GPa.`, what === 'change' ? 'By how much does the bar get longer, in mm?' : count === 1 ? 'What is the stress in the bar, in MPa?' : 'What is the highest stress in the bar, in MPa?'],
      ask: what === 'change' ? 'Change of length (mm)' : 'Stress (MPa)',
      kind: 'number',
      value,
      tolerance: value * 0.005,
      answer: showAxial(value),
      hint: what === 'change' ? 'For each segment δ = PL/(AE) with A = πd²/4, in N and mm with E in MPa. Add the segments.' : 'σ = P/A with A = πd²/4. The force is the same in every segment, so the thinnest one has the highest stress.',
      working: what === 'change' ? [...out.rows.flatMap((x) => x.lines.map((l) => (count === 1 ? l : `Segment ${x.index}: ${l}`) + '.')), out.totalLine] : [...out.rows.flatMap((x) => x.lines.slice(0, 2).map((l) => (count === 1 ? l : `Segment ${x.index}: ${l}`) + '.')), out.maxLine],
    };
  },
  rectifier(r) {
    const kind = pick(r, ['half', 'centre', 'bridge'] as const);
    const vrms = pick(r, [6, 9, 12, 15, 24, 110, 230] as const);
    const load = pick(r, [100, 220, 470, 1000] as const);
    const out = solveRectifier({ kind, vrms, load, frequency: 50, drop: 0 });
    const what = pick(r, ['vdc', 'idc', 'piv'] as const);
    const value = Number((what === 'vdc' ? out.vdc : what === 'idc' ? out.idc * 1000 : out.piv).toPrecision(4));
    const circuit =
      kind === 'half'
        ? `A half-wave rectifier is fed from a transformer secondary of ${vrms} V RMS and drives a ${load} Ω resistive load.`
        : kind === 'centre'
          ? `A centre-tap full-wave rectifier has ${vrms} V RMS across each half of the secondary and drives a ${load} Ω resistive load.`
          : `A bridge rectifier is fed from a transformer secondary of ${vrms} V RMS and drives a ${load} Ω resistive load.`;
    const asked = {
      vdc: { line: 'What is the average (DC) load voltage, in volts?', ask: 'Vdc (V)', ids: ['vm', 'vp', 'vdc'] },
      idc: { line: 'What is the DC load current, in mA?', ask: 'Idc (mA)', ids: ['vm', 'vp', 'vdc', 'idc'] },
      piv: { line: 'What peak inverse voltage must each diode stand, in volts?', ask: 'PIV (V)', ids: ['vm', 'piv'] },
    }[what];
    return {
      prompt: [circuit, 'The diodes are ideal and there is no filter.', asked.line],
      ask: asked.ask,
      kind: 'number',
      value,
      tolerance: value * 0.005,
      answer: showRect(value),
      hint:
        what === 'piv'
          ? 'Vm = √2 × Vrms. The PIV is Vm for a half-wave or bridge rectifier and 2Vm for a centre-tap one.'
          : 'Vm = √2 × Vrms. The average of a half-wave output is Vm/π and of a full-wave output is 2Vm/π. Then Idc = Vdc/RL.',
      working: out.lines.filter((l) => asked.ids.includes(l.id)).map((l) => l.text + '.'),
    };
  },
  checksum(r) {
    const bits = pick(r, [8, 16] as const);
    const count = bits === 8 ? 4 : 3;
    const words = Array.from({ length: count }, () => int(r, 1, 2 ** bits - 1));
    const out = solveChecksum(bits, 'send', words);
    return {
      prompt: [
        `A sender uses the Internet checksum on ${bits}-bit words. The data words, in hexadecimal, are: ${words.map((w) => checksumHex(w, bits)).join(' ')}`,
        `What checksum does it send? Give it as ${bits / 4} hexadecimal digits.`,
      ],
      ask: `Checksum (${bits / 4} hex digits)`,
      kind: 'text',
      answer: out.resultText,
      hint: 'Add the words. Whenever the sum overflows the word size, add the carry back in at the bottom. The checksum is the complement of the final sum: subtract each hex digit from F.',
      working: out.lines.slice(0, 3).map((l) => l.text + '.'),
    };
  },
  ztest(r) {
    const mu0 = pick(r, [50, 100, 120, 500, 1200] as const);
    const root = pick(r, [6, 8, 10, 12] as const);
    const se = pick(r, [0.5, 1, 1.5, 2] as const);
    const n = root * root;
    const sigma = se * root;
    const k = pick(r, [-3, -2.5, -2, -1.5, -1, 1, 1.5, 2, 2.5, 3] as const);
    const mean = mu0 + k * se;
    const out = solveZ({ mean, mu0, sigma, n, tail: 'two', alpha: 0.05 });
    const value = Number(out.z.toPrecision(4));
    return {
      prompt: [
        `A sample of ${n} items has mean ${mean}. The population standard deviation is ${sigma}.`,
        `To test the claim that the population mean is ${mu0}, what is the test statistic z?`,
      ],
      ask: 'Test statistic z',
      kind: 'number',
      value,
      tolerance: 0.01,
      answer: String(value),
      hint: 'z = (sample mean − claimed mean) ÷ (σ/√n). Work out the standard error σ/√n first.',
      working: [out.lines[1]!.text + '.', out.lines[2]!.text + '.'],
    };
  },
  flexure(r) {
    const shape = pick(r, ['rect', 'rect', 'round'] as const);
    const moment = pick(r, [2, 4, 5, 8, 10, 12, 20] as const);
    const first = shape === 'rect' ? pick(r, [50, 60, 80, 100, 120] as const) : pick(r, [40, 50, 60, 80, 100] as const);
    const second = shape === 'rect' ? pick(r, [100, 150, 200, 240, 300] as const) : 0;
    const out = solveFlexure({ shape, moment, first, second });
    const value = Number(out.stress.toPrecision(4));
    return {
      prompt: [
        shape === 'rect'
          ? `A beam with a rectangular section ${first} mm wide and ${second} mm deep carries a bending moment of ${moment} kN·m about its horizontal axis.`
          : `A solid round shaft ${first} mm in diameter carries a bending moment of ${moment} kN·m.`,
        'What is the greatest bending stress, in MPa?',
      ],
      ask: 'Greatest bending stress (MPa)',
      kind: 'number',
      value,
      tolerance: value * 0.005,
      answer: String(value),
      hint: shape === 'rect' ? 'σ = M/Z with Z = bh²/6. Put the moment in N·mm (1 kN·m = 10⁶ N·mm) and the sizes in mm to get MPa.' : 'σ = M/Z with Z = πd³/32. Put the moment in N·mm (1 kN·m = 10⁶ N·mm) and the diameter in mm to get MPa.',
      working: out.lines.map((l) => (l.text.endsWith('.') ? l.text : l.text + '.')),
    };
  },
  lmtd(r) {
    const flow = pick(r, ['parallel', 'counter'] as const);
    const coldIn = pick(r, [20, 25, 30, 40] as const);
    const coldOut = coldIn + pick(r, [20, 30, 40] as const);
    const hotOut = coldOut + pick(r, [10, 20, 30, 40] as const);
    const hotIn = hotOut + pick(r, [30, 50, 60, 70] as const);
    const out = solveHx({ flow, hotIn, hotOut, coldIn, coldOut, duty: 100, u: 500 });
    const value = Number(out.lmtd.toPrecision(4));
    return {
      prompt: [
        `In a ${flow === 'parallel' ? 'parallel-flow' : 'counter-flow'} heat exchanger the hot fluid cools from ${hotIn} °C to ${hotOut} °C while the cold fluid warms from ${coldIn} °C to ${coldOut} °C.`,
        'What is the log mean temperature difference, in °C?',
      ],
      ask: 'LMTD (°C)',
      kind: 'number',
      value,
      tolerance: value * 0.005,
      answer: String(value),
      hint:
        flow === 'parallel'
          ? 'Both fluids enter at the same end, so ΔT₁ = hot in − cold in and ΔT₂ = hot out − cold out. Then LMTD = (ΔT₁ − ΔT₂)/ln(ΔT₁/ΔT₂).'
          : 'The fluids enter at opposite ends, so ΔT₁ = hot in − cold out and ΔT₂ = hot out − cold in. Then LMTD = (ΔT₁ − ΔT₂)/ln(ΔT₁/ΔT₂); if the two are equal, that is the answer.',
      working: out.lines.slice(0, 3).map((l) => l.text + '.'),
    };
  },
  availability(r) {
    const mtbf = pick(r, [200, 400, 500, 800, 1000, 2000] as const);
    const mttr = pick(r, [2, 4, 5, 8, 10, 20] as const);
    const units = pick(r, [1, 1, 2, 3] as const);
    const out = solveRel({ mtbf, mttr, units, layout: 'series' });
    const value = Number((out.systemAvailability * 100).toFixed(2));
    return {
      prompt: [
        units === 1
          ? `A server runs for ${mtbf} hours on average between failures (MTBF) and takes ${mttr} hours on average to repair (MTTR).`
          : `A service needs ${units} identical servers in a chain, and it is down whenever any one of them is down. Each server has an MTBF of ${mtbf} hours and an MTTR of ${mttr} hours.`,
        units === 1 ? 'What is its availability, as a percentage to 2 decimal places?' : 'What is the availability of the service, as a percentage to 2 decimal places?',
      ],
      ask: 'Availability (%)',
      kind: 'number',
      value,
      tolerance: 0.011,
      answer: String(value),
      hint: units === 1 ? 'Availability = MTBF/(MTBF + MTTR): the share of the time the server is up.' : 'First one server: A = MTBF/(MTBF + MTTR). In series every server must be up, so multiply: A(system) = A × A × …',
      working: out.lines.filter((l) => l.id === 'avail' || l.id === 'system').map((l) => l.text + '.'),
    };
  },
  division(r) {
    const method = pick(r, ['restoring', 'nonrestoring'] as const);
    const divisor = int(r, 2, 7);
    const dividend = int(r, divisor + 1, 15);
    const out = solveDivision({ dividend, divisor, bits: 4, method });
    return {
      prompt: [
        `Divide ${dividend} by ${divisor} with the ${method === 'restoring' ? 'restoring' : 'non-restoring'} division algorithm, using a 4-bit Q and M and a 5-bit A.`,
        `Q = ${out.rows[0]!.q}, M = ${out.m}, and A starts at 00000.`,
      ],
      ask: 'Contents of A and Q at the end (9 bits)',
      kind: 'text',
      answer: out.finalBits,
      hint:
        method === 'restoring'
          ? 'Four cycles. In each: shift A and Q left, then A = A − M. If A is negative, add M back and put 0 in Q₀; otherwise put 1 in Q₀.'
          : 'Four cycles. In each: shift A and Q left; subtract M if A was not negative before the shift, add M if it was. Q₀ = 1 when the new A is not negative. If A ends negative, add M once more.',
      working: [...out.rows.map((row) => `${row.cycle ? `Cycle ${row.cycle}. ` : ''}${row.action} → A = ${row.a}, Q = ${row.q}`), `${out.result}.`],
    };
  },
  sserror(r) {
    const ramp = pick(r, [true, false] as const);
    const a = pick(r, [2, 4, 5, 8] as const);
    const b = pick(r, [1, 2, 5, 10] as const);
    const k = pick(r, [4, 5, 8, 10, 20, 40] as const);
    const den = ramp ? [1, a, 0] : [1, a + b, a * b];
    const out = solveSs({ num: [k], den, amplitude: 1 });
    const value = Number((ramp ? out.rampError : out.stepError).toPrecision(4));
    return {
      prompt: ['A unity-feedback control system has the open-loop transfer function', `G(s) = ${k}/(${showPoly(den)})`, `What is the steady-state error for a unit ${ramp ? 'ramp' : 'step'} input?`],
      ask: `Steady-state error for a unit ${ramp ? 'ramp' : 'step'}`,
      kind: 'number',
      value,
      tolerance: value * 0.005,
      answer: String(value),
      hint: ramp
        ? 'One pole at the origin makes this a type 1 system. Find Kv = lim s·G(s) as s → 0, then e(ss) = 1/Kv.'
        : 'No pole at the origin makes this a type 0 system. Find Kp = G(0), then e(ss) = 1/(1 + Kp).',
      working: out.lines.filter((l) => l.id === 'type' || l.id === (ramp ? 'kv' : 'kp') || l.id === (ramp ? 'ramp' : 'step')).map((l) => (l.text.endsWith('.') ? l.text : l.text + '.')),
    };
  },
  markov(r) {
    const a = pick(r, [0.1, 0.2, 0.3, 0.4] as const);
    const b = pick(r, [0.2, 0.3, 0.5, 0.6] as const);
    const longRun = pick(r, [true, false] as const);
    const out = solveMarkov({ matrix: [[1 - a, a], [b, 1 - b]], start: [1, 0], steps: 2 });
    const value = Number((longRun ? out.stationary![0]! : out.history[2]![0]!).toPrecision(4));
    return {
      prompt: [
        `A machine is either working or broken. A working machine breaks down on any day with probability ${a}; a broken one is repaired by the next day with probability ${b}.`,
        longRun ? 'In the long run, what fraction of days is the machine working?' : 'The machine is working today. What is the probability that it is working two days from now?',
      ],
      ask: longRun ? 'Long-run probability of working' : 'Probability of working after 2 days',
      kind: 'number',
      value,
      tolerance: 0.002,
      answer: String(value),
      hint: longRun
        ? 'Solve πP = π with the two probabilities adding up to 1. For two states this gives π(working) = repair probability ÷ (breakdown probability + repair probability).'
        : 'Start from [1, 0] and multiply by the transition matrix twice, or add the two paths: stays working both days, or breaks and is repaired.',
      working: longRun
        ? [`Transition matrix with states working, broken: rows [${showProb(1 - a)}, ${a}] and [${b}, ${showProb(1 - b)}].`, `${out.stationaryLine.replace('A, B', 'working, broken')}.`]
        : [
            `Transition matrix with states working, broken: rows [${showProb(1 - a)}, ${a}] and [${b}, ${showProb(1 - b)}].`,
            `After 1 day: [${out.history[1]!.map(showProb).join(', ')}].`,
            `After 2 days: [${out.history[2]!.map(showProb).join(', ')}].`,
          ],
    };
  },
  chisq(r) {
    const k = pick(r, [3, 4, 5] as const);
    const observed = new Array<number>(k).fill(20);
    for (let t = 0; t < k; t++) {
      const from = int(r, 0, k - 1);
      const to = (from + int(r, 1, k - 1)) % k;
      const move = Math.min(int(r, 1, 6), observed[from]! - 8);
      observed[from]! -= move;
      observed[to]! += move;
    }
    const out = solveChi({ observed, alpha: 0.05 });
    const value = Number(out.chi.toPrecision(4));
    return {
      prompt: [`A spinner with ${k} equal sectors is spun ${k * 20} times. The sectors come up ${observed.join(', ')} times.`, 'To test whether the spinner is fair, what is the value of the chi-square statistic?'],
      ask: 'Chi-square statistic',
      kind: 'number',
      value,
      tolerance: 0.01,
      answer: String(value),
      hint: 'A fair spinner gives the same expected count for every sector: the total divided by the number of sectors. Then χ² = Σ(O − E)²/E.',
      working: [out.lines[1]!.text + '.', out.lines[2]!.text + '.'],
    };
  },
  regex(r) {
    const re = pick(r, ['(a+b)*abb', 'a*b*', '(ab+ba)*', 'a(a+b)*b', '(aa+b)*', 'a*ba*', '(a+b)*aa(a+b)*', 'b*(ab*ab*)*'] as const);
    const parsed = parseRegex(re);
    const nfa = solveRegex(parsed.tree, parsed.regex!, []).result!.nfa;
    const strings: string[] = [];
    for (let tries = 0; strings.length < 5 && tries < 200; tries++) {
      let s = '';
      const len = int(r, 1, 5);
      for (let i = 0; i < len; i++) s += pick(r, ['a', 'b'] as const);
      if (!strings.includes(s)) strings.push(s);
    }
    const verdicts = strings.map((s) => nfaAccepts(nfa, s));
    const value = verdicts.filter(Boolean).length;
    return {
      prompt: [`A language is described by the regular expression ${re}, where + means "or".`, `How many of these strings are in the language? ${strings.join(', ')}`],
      ask: 'Number of strings in the language (0 to 5)',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Take one string at a time and try to split it into pieces that match the parts of the expression, left to right. A starred part may be used zero times.',
      working: [...strings.map((s, i) => `${s}: ${verdicts[i] ? 'in the language' : 'not in the language'}.`), `So ${value} of the 5 strings match.`],
    };
  },
  evm(r) {
    const bac = pick(r, [50000, 80000, 100000, 200000] as const);
    const planned = pick(r, [20, 40, 50, 60] as const);
    const done = planned + pick(r, [-10, -5, 5, 10] as const);
    const ac = Math.round(((bac * done) / 100) * pick(r, [0.8, 1.25, 1.6] as const));
    const what = pick(r, ['spi', 'cpi', 'eac'] as const);
    const out = solveEvm({ bac, planned, done, ac });
    const value = Number((what === 'spi' ? out.spi : what === 'cpi' ? out.cpi : out.eac!).toPrecision(4));
    return {
      prompt: [
        `A software project has a total budget of ${showEvm(bac)}. By today ${planned}% of the work was planned, ${done}% is actually complete, and ${showEvm(ac)} has been spent.`,
        what === 'spi' ? 'What is the schedule performance index (SPI)?' : what === 'cpi' ? 'What is the cost performance index (CPI)?' : 'What is the estimate at completion (EAC = BAC/CPI)?',
      ],
      ask: what === 'spi' ? 'SPI' : what === 'cpi' ? 'CPI' : 'Estimate at completion',
      kind: 'number',
      value,
      tolerance: what === 'eac' ? value * 0.005 : 0.005,
      answer: String(value),
      hint:
        what === 'spi'
          ? 'Earned value EV = % complete × budget, planned value PV = planned % × budget, and SPI = EV/PV.'
          : what === 'cpi'
            ? 'Earned value EV = % complete × budget, and CPI = EV/AC where AC is the money spent.'
            : 'Find EV = % complete × budget, then CPI = EV/AC, then EAC = budget/CPI.',
      working: out.lines.filter((l) => (what === 'spi' ? ['pv', 'ev', 'spi'] : what === 'cpi' ? ['ev', 'cpi'] : ['ev', 'cpi', 'eac']).includes(l.id)).map((l) => (l.text.endsWith('.') ? l.text : l.text + '.')),
    };
  },
  transient(r) {
    const rc = pick(r, [true, false] as const);
    const volts = pick(r, [5, 9, 10, 12] as const);
    const ohms = rc ? pick(r, [1000, 2200, 4700, 10000] as const) : pick(r, [10, 20, 50, 100] as const);
    const store = rc ? pick(r, [10, 22, 47, 100] as const) : pick(r, [100, 200, 500, 1000] as const);
    const tau = rc ? ohms * store * 1e-3 : store / ohms;
    const ms = Number((tau * pick(r, [0.5, 1, 2, 3] as const)).toPrecision(3));
    const out = solveTransient({ circuit: rc ? 'rc' : 'rl', mode: 'rise', volts, ohms, store, ms });
    const value = rc ? Number(out.value.toPrecision(4)) : Number((out.value * 1000).toPrecision(4));
    return {
      prompt: rc
        ? [`An uncharged ${store} µF capacitor is connected through a ${ohms} Ω resistor to a ${volts} V supply at t = 0.`, `What is the capacitor voltage after ${sig4t(ms)} ms?`]
        : [`A ${store} mH inductor in series with a ${ohms} Ω resistor is switched onto a ${volts} V supply at t = 0, with no current at first.`, `What is the current after ${sig4t(ms)} ms, in milliamperes?`],
      ask: rc ? 'Capacitor voltage in V' : 'Current in mA',
      kind: 'number',
      value,
      tolerance: rc ? 0.01 : 0.1,
      answer: String(value),
      hint: rc ? 'Find τ = RC first, then v_C = V(1 − e^(−t/τ)). One time constant reaches about 63.2% of V.' : 'Find τ = L/R first; the final current is V/R, and i = (V/R)(1 − e^(−t/τ)).',
      working: [out.lines[0]! + '.', out.lines[1]! + '.', out.lines[2]! + '.', rc ? `v_C = ${sig4t(out.value)} V.` : `i = ${showAmps(out.value)}.`],
    };
  },
  alphabeta(r) {
    const leaves = Array.from({ length: 8 }, () => int(r, -9, 9));
    const askPruned = pick(r, [true, false] as const);
    const out = solveAlphaBeta({ branching: 2, depth: 3, leaves });
    const value = askPruned ? out.prunedLeaves.length : out.value;
    return {
      prompt: ['A game tree has MAX to move at the root, two moves at every position and depth 3. The leaf scores for MAX, left to right, are:', leaves.join(', ')],
      ask: askPruned ? 'Leaves never evaluated by alpha-beta (searching left to right)' : 'Minimax value of the root',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: askPruned
        ? 'Search left to right carrying α (best for MAX so far) and β (best for MIN so far). Stop looking at a node’s remaining children as soon as α ≥ β there.'
        : 'Work up from the leaves: the bottom MAX nodes take the larger of their two leaves, the MIN nodes above take the smaller, and the root takes the larger.',
      working: askPruned
        ? (out.cuts.length ? out.cuts : ['No cut-off happens with this ordering.']).concat([`${out.prunedLeaves.length} of 8 leaves are never evaluated.`])
        : [`Bottom MAX nodes: ${out.levels[2]!.map((n) => n.minimax).join(', ')}.`, `MIN nodes: ${out.levels[1]!.map((n) => n.minimax).join(', ')}.`, `Root (MAX): ${out.value}.`],
    };
  },
  bloom(r) {
    const bits = pick(r, [32, 64, 100, 128] as const);
    const n = pick(r, [4, 5, 8, 10] as const);
    const k = pick(r, [2, 3, 4] as const);
    const out = solveBloom({ bits, hashes: k, added: Array.from({ length: n }, (_, i) => `w${i}`), queries: [] });
    const value = Number((out.falsePositiveRate * 100).toPrecision(3));
    return {
      prompt: [`A Bloom filter has m = ${bits} bits and k = ${k} hash functions, and n = ${n} words have been added.`, 'Using the usual estimate, what is the chance (in percent) that a word never added is reported as possibly present?'],
      ask: 'False-positive chance in %',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, value * 0.01),
      answer: String(value),
      hint: 'A given bit is still 0 with probability e^(−kn/m). A false positive needs all k bits set: (1 − e^(−kn/m))^k.',
      working: [`kn/m = ${k} × ${n} ÷ ${bits} = ${Number(((k * n) / bits).toPrecision(4))}.`, `1 − e^(−kn/m) = ${Number((1 - Math.exp((-k * n) / bits)).toPrecision(4))}.`, `Raised to the power ${k}: ${Number(out.falsePositiveRate.toPrecision(4))}, which is ${value}%.`],
    };
  },
  clocks(r) {
    const events: ClockEvent[] = [];
    const open: { msg: string; from: number }[] = [];
    let next = 1;
    for (let i = 0; i < 7; i++) {
      const p = int(r, 0, 2);
      const name = String.fromCharCode(97 + i);
      const canRecv = open.findIndex((o) => o.from !== p);
      if (canRecv >= 0 && r() < 0.6) events.push({ name, process: p, kind: 'recv', message: open.splice(canRecv, 1)[0]!.msg });
      else if (r() < 0.5) {
        const msg = `m${next++}`;
        open.push({ msg, from: p });
        events.push({ name, process: p, kind: 'send', message: msg });
      } else events.push({ name, process: p, kind: 'local' });
    }
    const out = solveClocks({ processes: 3, events });
    const target = [...out.rows].reverse().find((e) => e.kind === 'recv') ?? out.rows[out.rows.length - 1]!;
    return {
      prompt: ['Three processes run these events in this order (Lamport clocks start at 0):', ...events.map((e) => `P${e.process + 1} ${e.name}${e.kind === 'local' ? '' : ` ${e.kind} ${e.message}`}`), `What is the Lamport timestamp of event ${target.name}?`],
      ask: `Lamport timestamp of ${target.name}`,
      kind: 'number',
      value: target.lamport,
      tolerance: 0,
      answer: String(target.lamport),
      hint: 'Every event adds 1 to its own process clock. A receive first takes the larger of its own clock and the timestamp carried by the message, then adds 1.',
      working: out.rows.filter((e) => e.process === target.process || e.kind !== 'local').map((e) => `${e.name} (P${e.process + 1}): L = ${e.lamport}.`),
    };
  },
  astar(r) {
    // Random walls until the goal can be reached (fixed seed, so always the same grid for a seed).
    for (;;) {
      const rows = Array.from({ length: 5 }, () => Array.from({ length: 7 }, (): string => (r() < 0.3 ? '#' : '.')));
      rows[0]![0] = 'S';
      rows[4]![6] = 'G';
      const grid = rows.map((x) => x.join(''));
      const out = solveAStar({ grid, start: [0, 0], goal: [4, 6] });
      if (out.astar.cost === null) continue;
      const askH = pick(r, [true, false] as const);
      const value = askH ? out.astar.expanded.length : out.astar.cost;
      return {
        prompt: ['On this grid (S start, G goal, # wall) you can move up, down, left or right, each move costing 1:', ...grid],
        ask: askH ? 'Cells expanded by A* with the Manhattan heuristic, until the goal is taken off the open list (ties: lowest h, then first found)' : 'Length of the shortest path in moves',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: askH ? 'Always expand the open cell with the lowest f = g + h, where h is the Manhattan distance to G. Count every cell you expand, including S and G.' : 'Find the route round the walls; with the Manhattan heuristic A* takes the cells with the lowest f = g + h first.',
        working: [`Path: ${out.astar.path.map(([a, b]) => `(${a},${b})`).join(' → ')}.`, `${out.astar.cost} moves; A* expanded ${out.astar.expanded.length} cells.`],
      };
    }
  },
  fourier(r) {
    const wave = pick(r, ['square', 'sawtooth', 'triangle'] as const);
    const A = pick(r, [1, 2, 3, 5, 10] as const);
    const n = wave === 'sawtooth' ? pick(r, [1, 2, 3, 4, 5] as const) : pick(r, [1, 3, 5, 7] as const);
    const b = fourierCoefficient(wave, A, n);
    const value = Number(b.toPrecision(4));
    return {
      prompt: [`A ${WAVE_INFO[wave].name.toLowerCase()} has amplitude A = ${A}${wave === 'square' ? ' (it is +A for the first half period and −A for the second)' : wave === 'sawtooth' ? ' (2At/T for −T/2 < t < T/2)' : ' (odd, reaching +A at T/4)'}.`, `What is the sine coefficient b_${n} of its Fourier series?`],
      ask: `b_${n}`,
      kind: 'number',
      value,
      tolerance: Math.max(0.001, Math.abs(value) * 0.005),
      answer: String(value),
      hint: WAVE_INFO[wave].formula + '.',
      working: [`${WAVE_INFO[wave].formula}.`, `With A = ${A} and n = ${n}: b_${n} = ${value}.`],
    };
  },
  segtree(r) {
    const values = Array.from({ length: 8 }, () => int(r, 1, 9));
    const l = int(r, 0, 5);
    const hi = int(r, l + 1, 7);
    const out = solveSeg({ values, op: 'sum', l, r: hi });
    const used = out.visits.filter((v) => v.kind === 'used');
    return {
      prompt: [`A sum segment tree is built over the array [${values.join(', ')}] (positions 0 to 7, node 1 covering all of it, each node split at the middle).`, `A query asks for the sum of positions ${l} to ${hi}. How many whole nodes does it combine?`],
      ask: 'Whole nodes combined',
      kind: 'number',
      value: used.length,
      tolerance: 0,
      answer: String(used.length),
      hint: 'Start at the root. A node fully inside the range is used whole; one partly inside is split into its two children; one outside is skipped.',
      working: [`Nodes used: ${used.map((v) => `[${v.lo}, ${v.hi}]`).join(', ')}.`, `Their sum: ${out.answer}.`],
    };
  },
  thevenin(r) {
    const vs = pick(r, [6, 9, 10, 12, 24] as const);
    const r1 = pick(r, [2, 4, 6, 10] as const);
    const r2 = pick(r, [4, 6, 12, 15] as const);
    const r3 = pick(r, [0, 1, 2, 5] as const);
    const ask = pick(r, ['vth', 'rth'] as const);
    const out = solveThevenin({ vs, r1, r2, r3, rl: 10 });
    const value = Number((ask === 'vth' ? out.vth : out.rth).toPrecision(4));
    return {
      prompt: [`A ${vs} V source has R1 = ${r1} Ω in series, then R2 = ${r2} Ω across the circuit, then R3 = ${r3} Ω in series to the output terminals A and B.`, ask === 'vth' ? 'What is the Thévenin voltage across A and B, in volts?' : 'What is the Thévenin resistance seen from A and B, in ohms?'],
      ask: ask === 'vth' ? 'Vth in V' : 'Rth in Ω',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.002),
      answer: String(value),
      hint: ask === 'vth' ? 'With A and B open, no current flows in R3, so Vth is the divider voltage across R2: Vs × R2 ÷ (R1 + R2).' : 'Replace the source with a wire: R1 and R2 are then in parallel, and R3 adds in series.',
      working: [ask === 'vth' ? out.lines[0]! + '.' : out.lines[1]! + '.'],
    };
  },
  consistent(r) {
    // A small ring with fixed server positions, so the question is about the rule, not the hash.
    const servers = ['A', 'B', 'C', 'D'];
    const pos = [...new Set(Array.from({ length: 4 }, () => int(r, 0, 35) * 10))];
    while (pos.length < 4) pos.push(((pos.at(-1)! + 50) % 360));
    const ring = pos.map((p, i) => ({ pos: p, server: servers[i]!, label: servers[i]! })).sort((a, b) => a.pos - b.pos);
    const key = int(r, 0, 359);
    const owner = (ring.find((p) => p.pos >= key) ?? ring[0]!).server;
    const value = servers.indexOf(owner) + 1;
    return {
      prompt: [`On a consistent-hashing ring of 0 to 359, the servers sit at: ${ring.map((p) => `${p.server} at ${p.pos}`).join(', ')}.`, `A key hashes to position ${key}. A key belongs to the first server at or clockwise after it (wrapping past 359 to 0).`],
      ask: 'Which server stores it? Type 1 for A, 2 for B, 3 for C or 4 for D',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Go clockwise (upwards) from the key until you reach a server; if none is left before 359, wrap round to the lowest position.',
      working: [`The first server at or after ${key} is ${owner}, so the answer is ${value}.`],
    };
  },
  logistic(r) {
    const w = pick(r, [0.5, 1, 1.5, 2, 3] as const);
    const b = pick(r, [-6, -4, -3, -2, 1] as const);
    const x = pick(r, [0, 1, 2, 3, 4, 5] as const);
    const value = Number(sigmoid(w * x + b).toPrecision(3));
    return {
      prompt: [`A trained logistic regression model has weight w = ${w} and bias b = ${b}.`, `What probability does it give to class 1 for x = ${x}?`],
      ask: 'p = σ(w·x + b), to 3 significant figures',
      kind: 'number',
      value,
      tolerance: Math.max(0.001, value * 0.005),
      answer: String(value),
      hint: 'Work out z = w·x + b first, then σ(z) = 1 ÷ (1 + e^(−z)).',
      working: [`z = ${w} × ${x} + (${b}) = ${w * x + b}.`, `σ(z) = 1 ÷ (1 + e^(${-(w * x + b)})) = ${value}.`],
    };
  },
  semaphore(r) {
    const size = int(r, 2, 4);
    const steps = Array.from({ length: int(r, 5, 8) }, () => (r() < 0.6 ? 'P1' : 'C1'));
    const out = solveSemaphore({ size, steps });
    const last = out.rows.at(-1)!;
    const askFull = pick(r, [true, false] as const);
    const value = askFull ? last.full : last.empty;
    return {
      prompt: [`A bounded buffer holds ${size} items. Semaphores start at empty = ${size} and full = 0; producer P1 does wait(empty) … signal(full), consumer C1 does wait(full) … signal(empty).`, `They run in this order (a blocked process just waits; when woken it finishes): ${steps.join(' ')}.`],
      ask: askFull ? 'Value of full at the end' : 'Value of empty at the end',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Track the number of items in the buffer: a producer adds one unless the buffer is full, a consumer removes one unless it is empty. full = items, empty = size − items.',
      working: out.rows.map((x) => `${x.step}. ${x.note}`).slice(-4).concat([`At the end: empty = ${last.empty}, full = ${last.full}.`]),
    };
  },
  brayton(r) {
    const rp = pick(r, [4, 6, 8, 10, 12, 16, 20] as const);
    const t1 = pick(r, [290, 300] as const);
    const t3 = pick(r, [1000, 1200, 1400] as const);
    const out = solveBrayton({ t1, t3, rp, etaC: 1, etaT: 1, cp: 1.005, gamma: 1.4 });
    const askEta = pick(r, [true, false] as const);
    const value = Number((askEta ? out.eta * 100 : out.wnet).toPrecision(4));
    return {
      prompt: [`An ideal Brayton cycle takes in air at T1 = ${t1} K, has a pressure ratio of ${rp} and a turbine inlet temperature T3 = ${t3} K.`, 'Use γ = 1.4 and cp = 1.005 kJ/(kg·K).'],
      ask: askEta ? 'Thermal efficiency in %' : 'Net work in kJ per kg of air',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, Math.abs(value) * 0.003),
      answer: String(value),
      hint: askEta ? 'For the ideal cycle, η = 1 − 1 ÷ rp^((γ−1)/γ).' : 'T2 = T1 × rp^((γ−1)/γ) and T4 = T3 ÷ rp^((γ−1)/γ); net work = cp[(T3 − T4) − (T2 − T1)].',
      working: out.lines.slice(0, 2).concat(out.lines.slice(3)),
    };
  },
  bva(r) {
    const askValues = pick(r, [true, false] as const);
    if (askValues) {
      const lo = int(r, 0, 30);
      const hi = lo + int(r, 6, 90);
      const out = solveBva({ vars: [{ name: 'x', lo, hi }], mode: 'normal' });
      const vals = out.points[0]!.values;
      return {
        prompt: [`An input x is valid from ${lo} to ${hi} (whole numbers).`, 'List the five test values of normal boundary value analysis, smallest first. Take the nominal value as the middle of the range, rounded down.'],
        ask: 'The five values, separated by spaces',
        kind: 'text',
        answer: vals.join(' '),
        hint: 'Use min, min + 1, nominal, max − 1 and max.',
        working: [out.lines[0]!],
      };
    }
    const n = int(r, 1, 3);
    const mode = pick<BvaMode>(r, ['normal', 'robust', 'worst', 'robustworst']);
    const out = solveBva({ vars: Array.from({ length: n }, (_, i) => ({ name: `x${i + 1}`, lo: 1, hi: 100 })), mode });
    const label = { normal: 'normal', robust: 'robust', worst: 'worst-case', robustworst: 'robust worst-case' }[mode];
    return {
      prompt: [`A function takes ${n} independent input${n === 1 ? '' : 's'}, each valid from 1 to 100.`, `How many test cases does ${label} boundary value analysis give?`],
      ask: 'Number of test cases',
      kind: 'number',
      value: out.count,
      tolerance: 0,
      answer: String(out.count),
      hint: 'Normal: 4n + 1. Robust: 6n + 1. Worst case: 5^n. Robust worst case: 7^n.',
      working: [`${out.formula} = ${out.count} test cases.`],
    };
  },
  refrig(r) {
    const tl = pick(r, [-20, -10, -5, 0, 5] as const);
    const th = pick(r, [25, 30, 35, 40] as const);
    const ql = pick(r, [2, 5, 10, 20] as const);
    const cop = pick(r, [2, 2.5, 3, 4] as const);
    const out = solveRefrig({ tl, th, ql, cop });
    const what = pick(r, ['carnot', 'power', 'heat'] as const);
    const raw = what === 'carnot' ? out.copCarnot : what === 'power' ? out.w : out.qh;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`A refrigerator keeps a space at ${tl} °C and rejects heat to surroundings at ${th} °C. It removes ${ql} kW from the space with an actual COP of ${cop}.`.replace('-', '−')],
      ask: what === 'carnot' ? 'The Carnot (largest possible) COP between these temperatures' : what === 'power' ? 'Power input in kW' : 'Heat rejected to the surroundings in kW',
      kind: 'number',
      value,
      tolerance: Math.max(0.005, Math.abs(value) * 0.003),
      answer: String(value),
      hint: what === 'carnot' ? 'Use kelvin: COP = T_L ÷ (T_H − T_L).' : what === 'power' ? 'W = Q_L ÷ COP.' : 'Q_H = Q_L + W, with W = Q_L ÷ COP.',
      working: what === 'carnot' ? out.lines.slice(0, 2) : out.lines.slice(2, 4),
    };
  },
  seqdet(r) {
    const pattern = pick(r, ['101', '110', '1011', '1101', '0110', '1001', '111', '0101'] as const);
    const overlap = pick(r, [true, false] as const);
    const input = Array.from({ length: int(r, 10, 14) }, () => pick(r, ['0', '1'] as const)).join('');
    const out = solveSeqDet({ pattern, input, overlap });
    const askState = pick(r, [true, false] as const);
    const mode = overlap ? 'overlapping' : 'non-overlapping';
    if (askState) {
      return {
        prompt: [`A Mealy machine detects ${pattern} (${mode} matches). States S0 to S${pattern.length - 1} count how many bits of the pattern have been seen.`],
        ask: `After the bit that completes ${pattern}, which state number does it go to?`,
        kind: 'number',
        value: out.mealy[pattern.length - 1]![Number(pattern.at(-1))]![0],
        tolerance: 0,
        answer: String(out.mealy[pattern.length - 1]![Number(pattern.at(-1))]![0]),
        hint: overlap ? 'Find the longest proper prefix of the pattern that is also a suffix: its length is the state to go to.' : 'Without overlap, the machine starts again.',
        working: [out.lines[1]!],
      };
    }
    return {
      prompt: [`A sequence detector looks for ${pattern} (${mode} matches).`, `Input: ${input}`],
      ask: 'How many times does the output become 1?',
      kind: 'number',
      value: out.matches.length,
      tolerance: 0,
      answer: String(out.matches.length),
      hint: overlap ? 'Count every place the pattern ends, even if it shares bits with the previous match.' : 'After each match, start looking again from the next bit.',
      working: [out.matches.length ? `Matches end at bits ${out.matches.join(', ')}.` : 'The pattern never appears.'],
    };
  },
  addrmode(r) {
    const a = int(r, 3, 9) * 100;
    const pc = int(r, 1, 2) * 100 + 2;
    const r1 = int(r, 3, 6) * 100;
    const xr = pick(r, [50, 100, 150] as const);
    const words = new Map<number, number>();
    const put = (addr: number) => {
      if (!words.has(addr)) words.set(addr, int(r, 1, 9) * 100 + int(r, 0, 9) * 10);
    };
    put(a);
    put(words.get(a)!);
    put(r1);
    put(r1 - 1);
    put(pc + a);
    put(a + xr);
    const memory = [...words.entries()].sort((x, y) => x[0] - y[0]).map(([addr, value]) => ({ addr, value }));
    const mode = pick<AddrModeId>(r, ['direct', 'indirect', 'regindirect', 'autodec', 'relative', 'indexed']);
    const out = solveAddrMode({ a, pc, r1, xr, memory, mode });
    const askEa = pick(r, [true, false] as const);
    const value = askEa ? out.chosen.ea! : out.chosen.operand;
    return {
      prompt: [`A two-word instruction LOAD AC has address field A = ${a}. After fetching it, PC = ${pc}. R1 = ${r1} and the index register XR = ${xr}.`, `Memory: ${memory.map((w) => `M[${w.addr}] = ${w.value}`).join(', ')}.`, `The mode is ${out.chosen.name.toLowerCase()}.`],
      ask: askEa ? 'Effective address' : 'Operand loaded into AC',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: `${out.chosen.name}: ${out.chosen.rule}.`,
      working: [out.chosen.working],
    };
  },
  gears(r) {
    const k = pick(r, [1, 2, 2, 3] as const);
    const pairs = Array.from({ length: k }, (): [number, number] => [pick(r, [12, 15, 18, 20, 24, 25] as const), pick(r, [30, 36, 40, 45, 48, 50, 60] as const)]);
    const speed = pick(r, [600, 900, 1200, 1440, 1500, 1800] as const);
    const torque = pick(r, [5, 8, 10, 12, 20] as const);
    const out = solveGears({ pairs, speed, torque, eta: 1 });
    const last = out.shafts.at(-1)!;
    const askSpeed = pick(r, [true, false] as const);
    const value = Number((askSpeed ? last.speed : last.torque).toPrecision(4));
    return {
      prompt: [`A gear train has the meshing pairs ${pairs.map(([a, b]) => `${a}-${b}`).join(', ')} (driver-driven teeth; each driven gear shares a shaft with the next driver).`, `The input shaft turns at ${speed} rpm with a torque of ${torque} N·m. Ignore losses.`],
      ask: askSpeed ? 'Output speed in rpm' : 'Output torque in N·m',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, Math.abs(value) * 0.003),
      answer: String(value),
      hint: askSpeed ? 'Output speed = input speed × the product of (driver teeth ÷ driven teeth).' : 'With no losses, torque × speed is the same on every shaft, so torque rises as speed falls.',
      working: [out.lines[0]!, askSpeed ? out.lines[1]! : out.lines[4]!],
    };
  },
  bode(r) {
    const k = pick(r, [2, 5, 10, 20, 50, 100] as const);
    const n = pick(r, [0, 1, 1, 2] as const);
    const poles = pick(r, [[2, 10], [1, 10], [5, 50], [1, 20], [2, 20]] as const).slice();
    const zeros = n === 2 ? [pick(r, [0.5, 1] as const)] : [];
    const g = { k, n, zeros, poles };
    const w = pick(r, [0.1, 3, 4, 5, 30, 100] as const);
    const askPhase = pick(r, [true, false] as const);
    const form = `G(s) = ${k}${zeros.map((z) => `(1 + s/${z})`).join('')} ÷ [${n ? (n === 1 ? 's' : 's^2') : ''}${poles.map((p) => `(1 + s/${p})`).join('')}]`;
    const value = Number((askPhase ? bodePhase(g, w) : bodeAsymDb(g, w)).toPrecision(4));
    return {
      prompt: [`The open-loop transfer function is ${form}.`, `Take ω = ${w} rad/s.`],
      ask: askPhase ? 'Exact phase in degrees (negative for a lag)' : 'Magnitude on the straight-line (asymptotic) Bode plot, in dB',
      kind: 'number',
      value,
      tolerance: askPhase ? 0.2 : 0.1,
      answer: String(value),
      hint: askPhase ? 'Phase = −90° per pole at the origin + tan⁻¹(ω/z) for each zero − tan⁻¹(ω/p) for each pole.' : 'Start at 20 log K − 20n log ω, then for every corner below ω add 20 log(ω/z) for a zero or subtract 20 log(ω/p) for a pole.',
      working: [`20 log K = ${showBode(20 * Math.log10(k))} dB`, askPhase ? `Phase at ${w} rad/s = ${showBode(bodePhase(g, w))}°` : `Asymptote at ${w} rad/s = ${showBode(bodeAsymDb(g, w))} dB`],
    };
  },
  shiftreg(r) {
    const kind = pick<ShiftKind>(r, ['ring', 'johnson', 'lfsr', 'lfsr']);
    const n = int(r, 3, 5);
    const tapSets: Record<number, number[][]> = { 3: [[2, 3], [1, 3]], 4: [[3, 4], [1, 4], [2, 4]], 5: [[3, 5], [2, 5], [1, 2, 3, 5]] };
    const taps = kind === 'lfsr' ? pick(r, tapSets[n]!) : [];
    let seed = kind === 'johnson' ? '0'.repeat(n) : kind === 'ring' ? `1${'0'.repeat(n - 1)}` : Array.from({ length: n }, () => pick(r, ['0', '1'] as const)).join('');
    if (/^0+$/.test(seed)) seed = `${'0'.repeat(n - 1)}1`;
    const out = solveShift({ kind, seed, taps });
    const askState = pick(r, [true, false] as const);
    const k = int(r, 2, Math.min(out.rows.length - 1, 6));
    const feedback = kind === 'ring' ? `Q1 ← Q${n}` : kind === 'johnson' ? `Q1 ← NOT Q${n}` : `Q1 ← ${taps.map((t) => `Q${t}`).join(' ⊕ ')}`;
    const base = [`A ${n}-bit ${SHIFT_NAMES[kind].replace('LFSR', 'linear-feedback shift register')} shifts right on every clock (Qi ← Q(i−1)) with ${feedback}.`, `It starts at Q1…Q${n} = ${seed}.`];
    if (askState && out.rows.length > 2) {
      return {
        prompt: base,
        ask: `State Q1…Q${n} after ${k} clocks, as ${n} bits`,
        kind: 'text',
        answer: out.rows[k]!.state,
        hint: 'Shift every bit one place right and put the feedback bit into Q1; repeat once per clock.',
        working: out.rows.slice(0, k + 1).map((x) => `Clock ${x.clock}: ${x.state}`),
      };
    }
    return {
      prompt: base,
      ask: 'How many clocks until the starting state comes back (the period)?',
      kind: 'number',
      value: out.period,
      tolerance: 0,
      answer: String(out.period),
      hint: kind === 'ring' ? 'A single 1 goes round n flip-flops.' : kind === 'johnson' ? 'A Johnson counter fills with 1s, then with 0s: 2n states.' : 'Step the register until the seed repeats; a maximal-length LFSR has 2^n − 1 states.',
      working: [out.lines.find((l) => l.startsWith('The seed'))!],
    };
  },
  venturi(r) {
    const kind = pick<MeterKind>(r, ['venturi', 'venturi', 'orifice']);
    const d1 = pick(r, [100, 150, 200, 250, 300] as const);
    const d2 = d1 * pick(r, [0.4, 0.5, 0.6] as const);
    const cd = kind === 'venturi' ? pick(r, [0.96, 0.97, 0.98] as const) : pick(r, [0.6, 0.61, 0.62, 0.64] as const);
    const x = pick(r, [10, 12, 15, 18, 20, 25, 30] as const);
    const s = pick(r, [1, 1, 0.9, 0.85] as const);
    const out = solveVenturi({ kind, d1, d2, cd, x, sm: 13.6, s });
    const askHead = pick(r, [false, false, true] as const);
    const value = Number((askHead ? out.h : out.q * 1000).toPrecision(4));
    return {
      prompt: [`A ${kind === 'venturi' ? 'venturi meter' : 'orifice meter'} of ${d1} mm × ${d2} mm (C_d = ${cd}) carries a liquid of specific gravity ${s}.`, `A mercury (S = 13.6) differential manometer reads ${x} cm. Take g = 9.81 m/s².`],
      ask: askHead ? 'Pressure head difference h in metres of the flowing liquid' : 'Actual discharge in litres per second',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.004),
      answer: String(value),
      hint: askHead ? 'h = x (S_m ÷ S − 1), with x in metres.' : 'h = x (S_m ÷ S − 1); Q = C_d a1 a2 √(2gh) ÷ √(a1² − a2²). Multiply m³/s by 1000 for L/s.',
      working: askHead ? [out.lines[1]!] : [out.lines[0]!, out.lines[1]!, out.lines[3]!, out.lines[4]!],
    };
  },
  belt(r) {
    const kind = pick<BeltKind>(r, ['open', 'open', 'cross']);
    const d1 = pick(r, [200, 250, 300, 400, 450, 500] as const);
    const d2 = pick(r, [150, 200, 300, 600, 750] as const);
    const c = pick(r, [1000, 1500, 2000, 2500, 3000] as const);
    const n1 = pick(r, [200, 300, 480, 720, 960] as const);
    const mu = pick(r, [0.25, 0.3, 0.35] as const);
    const tmax = pick(r, [1000, 1500, 2000, 2500] as const);
    const out = solveBelt({ kind, d1, d2, c, n1, slip: 0, mu, tmax, m: 0 });
    const what = pick(r, ['angle', 'length', 'power'] as const);
    const value = Number((what === 'angle' ? (out.theta * 180) / Math.PI : what === 'length' ? out.length : out.power).toPrecision(4));
    return {
      prompt: [`An ${kind === 'open' ? 'open' : 'crossed'} flat belt joins a ${d1} mm driver pulley to a ${d2} mm driven pulley ${c} mm apart (centre to centre).`, `The driver turns at ${n1} rpm, μ = ${mu} and the largest belt tension is ${tmax} N. Ignore slip and centrifugal tension.`],
      ask: what === 'angle' ? (kind === 'open' ? 'Angle of contact on the smaller pulley in degrees' : 'Angle of contact in degrees') : what === 'length' ? 'Exact belt length in metres' : 'Power transmitted in kW',
      kind: 'number',
      value,
      tolerance: Math.max(what === 'length' ? 0.002 : 0.05, Math.abs(value) * 0.004),
      answer: String(value),
      hint: what === 'angle' ? (kind === 'open' ? 'sin φ = (r1 − r2)/x and θ = 180° − 2φ.' : 'sin φ = (r1 + r2)/x and θ = 180° + 2φ.') : what === 'length' ? (kind === 'open' ? 'L = 2√(x² − (r1 − r2)²) + r_big (π + 2φ) + r_small (π − 2φ).' : 'L = 2√(x² − (r1 + r2)²) + (r1 + r2)(π + 2φ).') : 'T2 = T1 ÷ e^(μθ) with θ in radians; P = (T1 − T2) × πd1N1/60.',
      working: what === 'angle' ? [out.lines[2]!] : what === 'length' ? [out.lines[2]!, out.lines[3]!] : [out.lines[1]!, out.lines[2]!, out.lines[4]!, out.lines[6]!],
    };
  },
  twopl(r) {
    const progs = [1, 2].map((t) => [...Array.from({ length: 2 }, () => `${pick(r, ['R', 'W'] as const)}${t}(${pick(r, ['A', 'B'] as const)})`), `C${t}`]);
    const ops: string[] = [];
    while (progs.some((p) => p.length)) {
      const live = progs.filter((p) => p.length);
      ops.push(pick(r, live).shift()!);
    }
    const mode = pick<TwoPlMode>(r, ['strict', 'strict', 'rigorous']);
    const text = ops.join(' ');
    const out = solveTwoPl({ text, mode });
    const askDeadlock = pick(r, [true, false] as const);
    const base = [`Run this schedule under ${TWOPL_NAMES[mode].toLowerCase()} (reads take S locks, writes take X locks; a transaction that cannot get a lock waits, and its later steps wait with it):`, text];
    if (askDeadlock) {
      return {
        prompt: base,
        ask: 'Does it end in a deadlock? Answer yes or no',
        kind: 'text',
        answer: out.deadlock ? 'yes' : 'no',
        hint: 'Follow the lock table step by step. A deadlock is a cycle of transactions each waiting for a lock the next one holds.',
        working: out.events.map((e) => `${e.n}. ${e.text}`),
      };
    }
    return {
      prompt: base,
      ask: 'How many times does a transaction have to wait for a lock (count each wait once)?',
      kind: 'number',
      value: out.waits,
      tolerance: 0,
      answer: String(out.waits),
      hint: 'A read waits only for an X lock held by another transaction; a write waits for any lock another transaction holds on that item.',
      working: out.events.map((e) => `${e.n}. ${e.text}`),
    };
  },
  memchip(r) {
    const chipWords = 2 ** pick(r, [10, 11, 12, 13, 14] as const);
    const chipBits = pick(r, [4, 8] as const);
    const words = chipWords * 2 ** int(r, 1, 4);
    const bits = chipBits * pick(r, [1, 2, 4] as const);
    const out = solveMemChip({ words, bits, chipWords, chipBits });
    const what = pick(r, ['chips', 'lines', 'decoder', 'bank'] as const);
    const addr = int(r, 0, words - 1);
    const base = [`A ${showWords(words)} × ${bits} word-addressable memory is built from ${showWords(chipWords)} × ${chipBits} chips.`];
    if (what === 'bank') {
      return {
        prompt: [...base, `Banks are numbered from 0, bank 0 holding the lowest addresses.`],
        ask: `Which bank holds address ${memChipHex(addr, out)} (hexadecimal)? Give the bank number in decimal`,
        kind: 'number',
        value: Math.floor(addr / chipWords),
        tolerance: 0,
        answer: String(Math.floor(addr / chipWords)),
        hint: `Each bank holds ${showWords(chipWords)} words, so the bank is the address ÷ ${chipWords}, rounded down (the top ${out.decoderIn} address bits).`,
        working: [out.lines[3]!, `Bank ${Math.floor(addr / chipWords)} holds ${memChipHex(Math.floor(addr / chipWords) * chipWords, out)} to ${memChipHex(Math.floor(addr / chipWords) * chipWords + chipWords - 1, out)}`],
      };
    }
    const value = what === 'chips' ? out.chips : what === 'lines' ? out.addrLines : out.decoderIn;
    return {
      prompt: base,
      ask: what === 'chips' ? 'How many chips are needed?' : what === 'lines' ? 'How many address lines does the memory need?' : 'How many inputs does the bank-select decoder have?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: what === 'chips' ? 'Chips = (memory words ÷ chip words) × (memory bits ÷ chip bits).' : what === 'lines' ? 'Address lines = log₂ of the number of words (1K = 2¹⁰).' : 'Decoder inputs = memory address lines − chip address lines.',
      working: what === 'chips' ? [out.lines[0]!] : what === 'lines' ? [out.lines[2]!] : [out.lines[2]!, out.lines[3]!],
    };
  },
  halstead(r) {
    const n1 = int(r, 4, 20);
    const n2 = int(r, 3, 30);
    const bigN1 = n1 + int(r, 5, 80);
    const bigN2 = n2 + int(r, 5, 80);
    const out = solveHalstead({ n1, n2, bigN1, bigN2 });
    const what = pick(r, ['volume', 'difficulty', 'effort', 'est'] as const);
    const raw = what === 'volume' ? out.volume : what === 'difficulty' ? out.difficulty : what === 'effort' ? out.effort : out.estLength;
    const value = Number(raw.toPrecision(4));
    const line = (id: string) => out.lines.find((l) => l.id === id)!.text;
    return {
      prompt: [`A program has n1 = ${n1} distinct operators and n2 = ${n2} distinct operands.`, `Operators are used N1 = ${bigN1} times in all and operands N2 = ${bigN2} times.`],
      ask: what === 'volume' ? 'Halstead volume V in bits' : what === 'difficulty' ? 'Difficulty D' : what === 'effort' ? 'Effort E = D × V' : 'Estimated length N̂',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.005),
      answer: String(value),
      hint: what === 'volume' ? 'V = N log₂ n with N = N1 + N2 and n = n1 + n2.' : what === 'difficulty' ? 'D = (n1/2) × (N2/n2).' : what === 'effort' ? 'Find V = N log₂ n and D = (n1/2)(N2/n2), then multiply.' : 'N̂ = n1 log₂ n1 + n2 log₂ n2.',
      working: what === 'volume' ? [line('vocab'), line('length'), line('volume')] : what === 'difficulty' ? [line('difficulty')] : what === 'effort' ? [line('vocab'), line('length'), line('volume'), line('difficulty'), line('effort')] : [line('est')],
    };
  },
  randvar(r) {
    const start = int(r, -2, 2);
    const step = pick(r, [1, 1, 2] as const);
    const xs = Array.from({ length: 4 }, (_, i) => start + i * step);
    const tenths = [1, 1, 1, 1];
    for (let left = 6; left > 0; left--) tenths[int(r, 0, 3)]! += 1;
    const ps = tenths.map((t) => t / 10);
    const what = pick(r, ['mean', 'var', 'cdf'] as const);
    const k = xs[int(r, 0, 2)]!;
    const out = solveRandVar({ xs, ps, a: xs[0]!, b: k });
    const raw = what === 'mean' ? out.mean : what === 'var' ? out.variance : out.pRange;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`A discrete random variable X has this probability mass function:`, ...xs.map((x, i) => `P(X = ${showRandVar(x)}) = ${ps[i]}`)],
      ask: what === 'mean' ? 'The mean E[X]' : what === 'var' ? 'The variance Var(X)' : `P(X ≤ ${showRandVar(k)})`,
      kind: 'number',
      value,
      tolerance: 0.005,
      answer: String(value),
      hint: what === 'mean' ? 'E[X] = Σ x·p(x).' : what === 'var' ? 'Var(X) = E[X²] − (E[X])², with E[X²] = Σ x²·p(x).' : `Add the probabilities of every value up to and including ${showRandVar(k)}.`,
      working: what === 'mean' ? [out.lines[1]!] : what === 'var' ? [out.lines[1]!, out.lines[2]!, out.lines[3]!] : [out.lines[5]!],
    };
  },
  tac(r) {
    const v = () => pick(r, ['a', 'b', 'c', 'd'] as const);
    const pair = () => `${v()} ${pick(r, ['+', '-', '*'] as const)} ${v()}`;
    const shapes = [
      () => { const p = pair(); return `x = (${p}) * (${p}) + ${v()}`; },
      () => { const p = `-${v()}`; return `x = ${v()} * ${p} + ${v()} * ${p}`; },
      () => `x = (${pair()}) / (${pair()}) - ${v()}`,
      () => { const p = pair(); return `x = ${v()} + (${p}) * ${v()} - (${p})`; },
    ];
    const text = pick(r, shapes)();
    const reuse = pick(r, [false, true] as const);
    const out = solveTac(parseTac(text, reuse).values!);
    const what = pick(r, ['temps', 'instrs'] as const);
    const value = what === 'temps' ? out.temps : out.instrs.length;
    return {
      prompt: [`Translate the statement ${text} into three-address code${reuse ? ', computing any repeated subexpression only once (as a DAG would)' : ', one instruction per operator with a new temporary for each result'}.`],
      ask: what === 'temps' ? 'How many temporaries (t1, t2, …) are used?' : 'How many instructions, counting the final copy into x?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: reuse ? 'Walk the tree bottom-up; if an identical subexpression was already computed, use its temporary instead of a new one.' : 'Each operator (including unary minus) makes one instruction and one temporary; the assignment adds a copy.',
      working: out.instrs.map((i) => i.text),
    };
  },
  linrec(r) {
    // Integer roots keep the working by hand short.
    const r1 = pick(r, [-3, -2, -1, 1, 2, 3, 4] as const);
    const r2 = pick(r, [-2, -1, 1, 2, 3] as const);
    const c1 = r1 + r2;
    const c2 = -r1 * r2;
    const a0 = int(r, 0, 3);
    const a1 = int(r, 1, 6);
    const n = int(r, 4, 6);
    const out = solveLinRec({ c1, c2, a0, a1, n });
    const what = pick(r, ['term', 'root'] as const);
    const value = what === 'term' ? out.terms[n]! : Math.max(...out.roots);
    const fmt = (c: number) => (c < 0 ? `− ${-c}` : `+ ${c}`);
    return {
      prompt: [`aₙ = ${showLinRec(c1)}·aₙ₋₁ ${fmt(c2)}·aₙ₋₂ for n ≥ 2, with a0 = ${a0} and a1 = ${a1}.`],
      ask: what === 'term' ? `a${n}` : out.roots.length === 1 ? 'The repeated root of the characteristic equation' : 'The larger root of the characteristic equation',
      kind: 'number',
      value,
      tolerance: what === 'term' ? 0 : 0.001,
      answer: String(value),
      hint: what === 'term' ? 'Apply the recurrence term by term from a0 and a1, or use the closed form.' : 'Solve r² − c1·r − c2 = 0.',
      working: what === 'term' ? [`Terms: ${out.terms.map(showLinRec).join(', ')}`, out.lines[out.lines.length - 2]!] : [out.lines[0]!, out.lines[1]!],
    };
  },
  lu(r) {
    // Build A from whole-number L and U so the working stays in small numbers.
    const n = pick(r, [2, 3, 3] as const);
    const L = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (__, j) => (i === j ? 1 : j < i ? int(r, -3, 3) : 0)));
    const U = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (__, j) => (i === j ? pick(r, [-3, -2, -1, 1, 2, 3, 4] as const) : j > i ? int(r, -3, 4) : 0)));
    const a = L.map((row, i) => U.map((_, j) => row.reduce((acc, v, k) => acc + v * U[k]![j]!, 0)));
    const x = Array.from({ length: n }, () => int(r, -3, 3));
    const b = a.map((row) => row.reduce((acc, v, j) => acc + v * x[j]!, 0));
    const out = solveLU({ a, b, method: 'doolittle' });
    const what = pick(r, ['l', 'u', 'det', 'x'] as const);
    const sub = ['₁', '₂', '₃'];
    let ask: string;
    let value: number;
    let working: string[];
    if (what === 'l') {
      const i = int(r, 1, n - 1);
      const j = int(r, 0, i - 1);
      ask = `l${sub[i]}${sub[j]} of Doolittle's L`;
      value = out.L[i]![j]!;
      working = [out.steps.find((s) => s.which === 'L' && s.i === i && s.j === j)!.text];
    } else if (what === 'u') {
      const i = int(r, 1, n - 1);
      const j = int(r, i, n - 1);
      ask = `u${sub[i]}${sub[j]} of Doolittle's U`;
      value = out.U[i]![j]!;
      working = [out.steps.find((s) => s.which === 'U' && s.i === i && s.j === j)!.text];
    } else if (what === 'det') {
      ask = 'det A';
      value = out.det;
      working = [out.lines[2]!];
    } else {
      const k = int(r, 0, n - 1);
      ask = `x${sub[k]}`;
      value = x[k]!;
      working = [out.lines[3]!, out.lines[4]!];
    }
    return {
      prompt: [`A = [${a.map((row) => row.map(showLU).join(' ')).join('; ')}]${what === 'x' ? ` and b = (${b.map(showLU).join(', ')})` : ''}.`, `Factorise A = LU by Doolittle's method (1s on L's diagonal, no row swaps)${what === 'x' ? ', then solve Ax = b' : ''}.`],
      ask,
      kind: 'number',
      value,
      tolerance: 0.001,
      answer: String(value),
      hint: what === 'det' ? 'det A is the product of U\'s diagonal, because L\'s diagonal is all 1s.' : what === 'x' ? 'Solve Ly = b from the top, then Ux = y from the bottom.' : 'Row k of U first (aₖⱼ minus the known products), then column k of L (the same, divided by uₖₖ).',
      working,
    };
  },
  pid(r) {
    const K = int(r, 1, 4);
    const tau1 = pick(r, [0.5, 1, 2] as const);
    const tau2 = pick(r, [0.2, 0.5, 1] as const);
    const kp = int(r, 1, 10);
    const kd = pick(r, [0, 0, 0.5, 1] as const);
    const what = pick(r, ['ss', 'zeta', 'os', 'kimax'] as const);
    const plant = `G(s) = ${K} / ((${tau1}s + 1)(${tau2}s + 1)) in a unity-feedback loop`;
    if (what === 'kimax') {
      const a2 = tau1 * tau2;
      const a1 = tau1 + tau2 + K * kd;
      const a0 = 1 + K * kp;
      const value = (a1 * a0) / (a2 * K);
      return {
        prompt: [`${plant}, with a PID controller Kp = ${kp}, Kd = ${kd} (derivative on the measurement).`, 'The characteristic equation is τ1τ2·s³ + (τ1 + τ2 + K·Kd)s² + (1 + K·Kp)s + K·Ki = 0.'],
        ask: 'The largest Ki for which the loop is stable',
        kind: 'number',
        value,
        tolerance: Math.max(0.01, value * 0.005),
        answer: showPID(value),
        hint: 'Routh for a cubic a3s³ + a2s² + a1s + a0: stable when every coefficient is positive and a2·a1 > a3·a0.',
        working: [`a3 = ${showPID(a2)}, a2 = ${showPID(a1)}, a1 = ${showPID(a0)}, a0 = ${K}·Ki`, `${showPID(a1)} × ${showPID(a0)} > ${showPID(a2)} × ${K}·Ki, so Ki < ${showPID(value)}`],
      };
    }
    const out = solvePID({ K, tau1, tau2, kp, ki: 0, kd, tEnd: 20 });
    const z = out.zeta!;
    const os = z < 1 ? 100 * Math.exp((-z * Math.PI) / Math.sqrt(1 - z * z)) : 0;
    const ask = what === 'ss' ? 'The steady-state error for a unit step' : what === 'zeta' || z >= 1 ? 'The closed-loop damping ratio ζ' : 'The percentage overshoot of the step response';
    const value = what === 'ss' ? out.ssError : what === 'zeta' || z >= 1 ? z : os;
    return {
      prompt: [`${plant}, with proportional${kd ? ' and derivative' : ''} control: Kp = ${kp}${kd ? `, Kd = ${kd} (derivative on the measurement)` : ''}, Ki = 0.`],
      ask,
      kind: 'number',
      value,
      tolerance: what === 'os' && z < 1 ? 0.2 : 0.002,
      answer: showPID(value),
      hint: what === 'ss' ? 'Without integral action the output settles at K·Kp/(1 + K·Kp).' : 'Write the closed-loop characteristic equation τ1τ2·s² + (τ1 + τ2 + K·Kd)s + (1 + K·Kp) = 0 and compare it with s² + 2ζωn·s + ωn².',
      working: [out.lines[0]!, out.lines[1]!, ...(what === 'ss' ? [out.lines[2]!] : z < 1 && what === 'os' ? [out.lines[out.lines.length - 1]!] : [])],
    };
  },
  fin(r) {
    const d = pick(r, [2, 3, 5, 8, 10] as const);
    const L = pick(r, [20, 40, 50, 80, 100] as const);
    const k = pick(r, [15, 45, 200, 385] as const);
    const h = pick(r, [10, 25, 50, 100] as const);
    const tb = pick(r, [80, 100, 150, 200] as const);
    const tinf = pick(r, [20, 25, 30] as const);
    const askEta = pick(r, [true, false] as const);
    const out = solveFin({ shape: 'pin', tip: 'adiabatic', d: d / 1000, w: 0, L: L / 1000, k, h, tb, tinf });
    const value = Number((askEta ? out.eta! * 100 : out.q).toPrecision(4));
    return {
      prompt: [`A pin fin of diameter ${d} mm and length ${L} mm (k = ${k} W/(m·K)) sticks out of a wall at ${tb} °C into air at ${tinf} °C with h = ${h} W/(m²·K).`, 'Treat the tip as insulated.'],
      ask: askEta ? 'Fin efficiency in %' : 'Heat lost by the fin in W',
      kind: 'number',
      value,
      tolerance: Math.max(askEta ? 0.05 : 0.0005, Math.abs(value) * 0.003),
      answer: showFin(value),
      hint: askEta ? 'm = √(hP ÷ kAc) with P = πD and Ac = πD²/4; for an insulated tip η = tanh(mL) ÷ mL.' : 'm = √(hP ÷ kAc) with P = πD and Ac = πD²/4; q = √(hPkAc)·(Tb − T∞)·tanh(mL).',
      working: out.lines.slice(0, askEta ? 5 : 4),
    };
  },
  cla(r) {
    const kind = pick(r, ['carry', 'group', 'ripple', 'block'] as const);
    if (kind === 'ripple' || kind === 'block') {
      const n = pick(r, [8, 12, 16, 20, 24, 32] as const);
      const blocks = n / 4;
      const value = kind === 'ripple' ? 2 * n : 2 * blocks + 1;
      return {
        prompt: [
          `An ${n}-bit adder is built ${kind === 'ripple' ? 'from full adders in a ripple-carry chain' : `from ${blocks} four-bit carry-lookahead blocks, with the carry rippling from block to block`}.`,
          'Every AND, OR and XOR gate takes one gate delay Δ. A full adder makes its carry with a two-level AND–OR circuit; a lookahead block forms P and G in 1Δ and its carries in 2Δ more.',
        ],
        ask: 'Gate delays (Δ) until the final carry-out is ready',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: kind === 'ripple' ? 'Each full adder adds 2Δ to the carry, so Cn is ready after 2nΔ.' : 'The first block’s carry-out is ready at 3Δ (1Δ for P and G, 2Δ for the AND–OR); each later block adds 2Δ.',
        working: kind === 'ripple' ? [`${n} stages × 2Δ = ${value}Δ.`] : [`First block: 3Δ. ${blocks - 1} more block${blocks === 2 ? '' : 's'} × 2Δ = ${2 * (blocks - 1)}Δ.`, `Carry-out after ${value}Δ.`],
      };
    }
    const n = kind === 'group' ? 4 : 8;
    let a = '';
    let b = '';
    for (let i = 0; i < n; i++) {
      a += r() < 0.5 ? '0' : '1';
      b += r() < 0.5 ? '0' : '1';
    }
    const out = solveCla({ a, b, cin: 0 });
    if (kind === 'group') {
      const g = out.groups[0]!;
      return {
        prompt: [`A 4-bit carry-lookahead block adds A = ${a} and B = ${b}.`, 'What is its group generate G* = G3 + P3·G2 + P3·P2·G1 + P3·P2·P1·G0 (0 or 1)?'],
        ask: 'Group generate G*',
        kind: 'number',
        value: g.g,
        tolerance: 0,
        answer: String(g.g),
        hint: 'Pi = Ai XOR Bi and Gi = Ai AND Bi, bit 0 on the right. G* is 1 when some bit generates a carry and every bit above it in the group propagates it.',
        working: [`P3…P0 = ${out.bits.map((x) => x.p).reverse().join('')}, G3…G0 = ${out.bits.map((x) => x.g).reverse().join('')}.`, g.line],
      };
    }
    const i = int(r, 2, 8);
    const c = out.carries[i - 1]!;
    return {
      prompt: [`An 8-bit carry-lookahead adder adds A = ${a} and B = ${b} with carry-in C0 = 0.`, `What is the carry C${i}${i === 8 ? ' (the carry-out)' : ` into bit ${i}`} (0 or 1)? Bit 0 is on the right.`],
      ask: `Carry C${i}`,
      kind: 'number',
      value: c.value,
      tolerance: 0,
      answer: String(c.value),
      hint: `Pi = Ai XOR Bi and Gi = Ai AND Bi. C${i} is 1 when some bit below ${i} generates a carry and every bit between it and bit ${i} propagates it.`,
      working: [`P7…P0 = ${out.bits.map((x) => x.p).reverse().join('')}, G7…G0 = ${out.bits.map((x) => x.g).reverse().join('')}.`, c.numbers, c.why],
    };
  },
  tso(r) {
    const n = pick(r, [2, 3]);
    // Every transaction 1..n takes part, so TS(Ti) = i as the prompt says.
    let ops: string[] = [];
    do ops = Array.from({ length: int(r, 4, 6) }, () => `${pick(r, ['R', 'W'] as const)}${int(r, 1, n)}(${pick(r, ['A', 'B'] as const)})`);
    while (!Array.from({ length: n }, (_, i) => i + 1).every((t) => ops.some((o) => o[1] === String(t))));
    const mode = pick<TsoMode>(r, ['basic', 'basic', 'thomas']);
    const p = parseTso(ops.join(' '), '', mode).values!;
    const out = solveTso(p);
    const rule = mode === 'thomas' ? 'timestamp ordering with the Thomas write rule' : 'basic timestamp ordering';
    const base = [`Run this schedule under ${rule}. TS(T1) < TS(T2)${n === 3 ? ' < TS(T3)' : ''}, and every R-TS and W-TS starts at 0. A rolled-back transaction's later operations do not run.`, p.ops.map((o) => o.text).join(' ')];
    const working = out.rows.map((x) => `${x.step}. ${x.note}`);
    if (pick(r, [true, false] as const)) {
      return {
        prompt: base,
        ask: 'How many of the reads and writes actually run (not rejected, skipped or ignored)?',
        kind: 'number',
        value: out.ran,
        tolerance: 0,
        answer: String(out.ran),
        hint: 'A read runs if TS(T) ≥ W-TS(item). A write runs if TS(T) ≥ R-TS(item) and TS(T) ≥ W-TS(item); otherwise the transaction is rolled back (or, under the Thomas rule, an obsolete write is ignored).',
        working,
      };
    }
    const x = pick(r, out.items);
    const last = out.rows[out.rows.length - 1]!;
    return {
      prompt: base,
      ask: `What is W-TS(${x}) at the end (TS(Ti) = i; 0 if no write to ${x} ran)?`,
      kind: 'number',
      value: last.wts[x]!,
      tolerance: 0,
      answer: String(last.wts[x]),
      hint: 'W-TS(item) becomes TS(T) only when a write by T actually runs. Rejected, skipped and ignored writes change nothing.',
      working,
    };
  },
  joint(r) {
    const xs = [0, 1];
    const ys = pick(r, [[0, 1], [0, 1, 2], [1, 2]] as const).slice();
    const cells = xs.length * ys.length;
    const tenths = Array.from({ length: cells }, () => 1);
    for (let left = 10 - cells; left > 0; left--) tenths[int(r, 0, cells - 1)]! += 1;
    const p = xs.map((_, i) => ys.map((_, j) => tenths[i * ys.length + j]! / 10));
    const given = int(r, 0, 1);
    const yk = int(r, 0, ys.length - 1);
    const out = solveJoint({ xs, ys, p, given });
    const what = pick(r, ['exy', 'cov', 'cond'] as const);
    const raw = what === 'exy' ? out.exy : what === 'cov' ? out.cov : out.conditional![yk]!;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [
        'X and Y have this joint probability table (rows: X, columns: Y):',
        ...xs.map((x, i) => `X = ${x}: ${ys.map((y, j) => `p(${x}, ${y}) = ${p[i]![j]}`).join(', ')}`),
      ],
      ask: what === 'exy' ? 'E[XY]' : what === 'cov' ? 'The covariance Cov(X, Y)' : `P(Y = ${ys[yk]} | X = ${xs[given]})`,
      kind: 'number',
      value,
      tolerance: what === 'cond' ? 0.005 : 0.0005,
      answer: String(value),
      hint:
        what === 'exy'
          ? 'E[XY] = Σ x·y·p(x, y): only cells with x ≠ 0 and y ≠ 0 add anything.'
          : what === 'cov'
            ? 'Cov(X, Y) = E[XY] − E[X]·E[Y]; find E[X] and E[Y] from the row and column sums.'
            : `Divide p(${xs[given]}, ${ys[yk]}) by the row sum p_X(${xs[given]}).`,
      working: what === 'exy' ? [out.lines[4]!] : what === 'cov' ? [out.lines[1]!, out.lines[2]!, out.lines[3]!, out.lines[4]!, out.lines[5]!] : [out.lines[1]!, out.lines[9]!],
    };
  },
  poset(r) {
    const n = pick(r, [12, 18, 20, 24, 28, 30, 36, 40, 42, 45, 50, 54] as const);
    const els = parsePoset(`D${n}`, '1', '1').values!.els;
    const inner = els.slice(1, -1);
    const a = pick(r, inner);
    let b = pick(r, inner);
    if (b === a) b = inner[(inner.indexOf(a) + 1) % inner.length]!;
    const out = solvePoset({ els, a, b });
    const what = pick(r, ['edges', 'join', 'meet', 'chain'] as const);
    const value = what === 'edges' ? out.covers.length : what === 'join' ? out.lub! : what === 'meet' ? out.glb! : out.chain.length;
    return {
      prompt: [`D${n} is the set of positive divisors of ${n}, {${els.join(', ')}}, ordered by divisibility (x ≤ y when x divides y).`],
      ask:
        what === 'edges'
          ? 'How many edges does its Hasse diagram have?'
          : what === 'join'
            ? `The least upper bound ${a} ∨ ${b}`
            : what === 'meet'
              ? `The greatest lower bound ${a} ∧ ${b}`
              : 'How many elements are in a longest chain?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        what === 'edges'
          ? 'Draw an edge from x up to y only when y/x is a prime number: nothing fits in between.'
          : what === 'join'
            ? 'In Dn the least upper bound of two divisors is their lcm.'
            : what === 'meet'
              ? 'In Dn the greatest lower bound of two divisors is their gcd.'
              : 'Climb from 1 to n multiplying by one prime at a time: the chain has one element per step plus 1.',
      working: what === 'edges' ? [out.lines[1]!] : what === 'join' ? [out.lines[4]!] : what === 'meet' ? [out.lines[5]!] : [out.lines[3]!],
    };
  },
  bblocks(r) {
    const n = int(r, 6, 10);
    const lines = Array.from({ length: n }, (_, i) => {
      const x = r();
      const tg = int(r, 1, n);
      const v = pick(r, ['i', 'j', 'k', 's'] as const);
      if (i === n - 1) return x < 0.5 ? `return ${v}` : `${v} = ${v} + ${int(r, 1, 4)}`;
      return x < 0.15 ? `goto ${tg}` : x < 0.4 ? `if ${v} < ${int(r, 2, 9)} goto ${tg}` : `${v} = ${pick(r, ['i', 'j', 'k', 's'] as const)} ${pick(r, ['+', '-', '*'] as const)} ${int(r, 1, 9)}`;
    });
    const out = solveBasicBlocks(parseBasicBlocks(lines.join('\n')).values!);
    const between = out.edges.filter((e) => e.to >= 0).length;
    const what = pick(r, ['blocks', 'blocks', 'edges'] as const);
    const value = what === 'blocks' ? out.blocks.length : between;
    return {
      prompt: ['Three-address code, lines numbered from 1:', ...lines.map((l, i) => `${i + 1}) ${l}`)],
      ask: what === 'blocks' ? 'How many basic blocks are there?' : 'How many edges join one block to another in the flow graph (count a block jumping to itself; do not count ENTRY or EXIT)?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        what === 'blocks'
          ? 'Leaders are line 1, every jump target and every line just after a jump or return; each leader starts one block.'
          : 'From each block: a goto gives one edge, a conditional jump gives its target plus the next block, and any other last line falls through to the next block.',
      working: [
        `Leaders: ${out.leaders.map((l) => `${l.line} (${l.reason})`).join('; ')}.`,
        ...out.blocks.map((b) => `${b.name}: ${b.first === b.last ? `line ${b.first}` : `lines ${b.first}–${b.last}`} → ${b.succ.map((s) => (s < 0 ? 'EXIT' : out.blocks[s]!.name)).join(', ')}`),
      ],
    };
  },
  amat(r) {
    const two = pick(r, [false, true, true] as const);
    const l1 = { time: pick(r, [1, 2, 5, 10] as const), hit: pick(r, [0.8, 0.85, 0.9, 0.95] as const) };
    const l2 = { time: pick(r, [10, 15, 20, 25] as const), hit: pick(r, [0.5, 0.6, 0.7, 0.8, 0.9] as const) };
    const memory = pick(r, [60, 80, 100, 120, 200] as const);
    const mode = pick(r, ['hierarchical', 'simultaneous'] as const);
    const levels = two ? [l1, l2] : [l1];
    const out = solveAmat(parseAmat(levels.map((l) => `${l.time} ${l.hit}`).join(', '), String(memory), mode).values!);
    return {
      prompt: [
        two
          ? `A two-level cache: L1 takes ${l1.time} ns with hit ratio ${l1.hit}; L2 takes ${l2.time} ns with hit ratio ${l2.hit} (of the accesses that reach it). Main memory takes ${memory} ns.`
          : `A cache takes ${l1.time} ns with hit ratio ${l1.hit}. Main memory takes ${memory} ns.`,
        mode === 'hierarchical' ? 'Each level is searched only after a miss in the level above (hierarchical access).' : 'All levels are searched at the same time (simultaneous access).',
      ],
      ask: 'Average memory access time (ns)',
      kind: 'number',
      value: out.amat,
      tolerance: 0.051,
      answer: String(Math.round(out.amat * 100) / 100),
      hint:
        mode === 'hierarchical'
          ? 'Every access pays L1; only misses go on and pay the next level: t1 + m1 × (t2 + m2 × Tm).'
          : 'Weight each level’s own time by the fraction of all accesses it serves; a miss does not add the time of the levels above.',
      working: [`${mode === 'hierarchical' ? 'Hierarchical' : 'Simultaneous'}: ${out.formula} = ${Math.round(out.amat * 10000) / 10000} ns.`],
    };
  },
  musa(r) {
    const model = pick(r, ['basic', 'basic', 'log'] as const);
    const lambda0 = pick(r, [10, 12, 15, 20, 25, 30] as const);
    const param = model === 'basic' ? pick(r, [100, 120, 150, 200, 250, 300] as const) : pick(r, [0.01, 0.02, 0.025, 0.05] as const);
    const failures = model === 'basic' ? Math.round((param * int(r, 2, 6)) / 10) : pick(r, [10, 20, 30, 40, 50] as const);
    const present = solveMusa(parseMusa(model, String(lambda0), String(param), String(failures), '1', '0').values!).present;
    const target = Math.max(0.5, Math.round(present * pick(r, [0.25, 0.4, 0.5] as const) * 2) / 2);
    const tau = pick(r, [5, 10, 20, 40] as const);
    const out = solveMusa(parseMusa(model, String(lambda0), String(param), String(failures), String(target), String(tau)).values!);
    const ask = pick(r, ['present', 'time', 'failures', 'at'] as const);
    const value = ask === 'present' ? out.present : ask === 'time' ? out.moreTime : ask === 'failures' ? out.moreFailures : out.failuresAt;
    const asks = {
      present: 'Present failure intensity (failures per CPU hour)',
      time: 'Additional execution time to reach the target (CPU hours)',
      failures: 'Additional failures to reach the target',
      at: `Expected failures after ${tau} CPU hours from the start`,
    } as const;
    return {
      prompt: [
        model === 'basic'
          ? `Musa's basic execution-time model: initial failure intensity λ0 = ${lambda0} failures per CPU hour and ν0 = ${param} failures expected in infinite time.`
          : `Musa's logarithmic Poisson model: initial failure intensity λ0 = ${lambda0} failures per CPU hour and failure intensity decay parameter θ = ${param} per failure.`,
        `The program has experienced ${failures} failures so far, and the target failure intensity is ${target} failures per CPU hour.`,
      ],
      ask: asks[ask],
      kind: 'number',
      value,
      tolerance: Math.max(0.051, Math.abs(value) * 0.005),
      answer: String(Math.round(value * 100) / 100),
      hint:
        model === 'basic'
          ? 'Basic model: λ(μ) = λ0(1 − μ/ν0), Δμ = (ν0/λ0)(λP − λF), Δτ = (ν0/λ0) ln(λP/λF), μ(τ) = ν0(1 − e^(−λ0τ/ν0)).'
          : 'Logarithmic model: λ(μ) = λ0 e^(−θμ), Δμ = (1/θ) ln(λP/λF), Δτ = (1/θ)(1/λF − 1/λP), μ(τ) = (1/θ) ln(λ0θτ + 1).',
      working: out.steps,
    };
  },
  ztrans(r) {
    const p1 = pick(r, [0.5, 0.8, -0.5, 0.25, 0.6] as const);
    const p2 = pick(r, [0, 0.2, -0.4, 0.3, 0.5] as const);
    const b1 = pick(r, [0, 1, 0.5, -1] as const);
    const a = [1, -(p1 + p2), p1 * p2].map((v) => Math.round(v * 10000) / 10000);
    const out = solveZtrans({ b: [1, b1], a, samples: 4 });
    const ask = pick(r, ['h2', 'h3', 'dc'] as const);
    const value = ask === 'h2' ? out.impulse[2]! : ask === 'h3' ? out.impulse[3]! : out.dcGain!;
    const show = (c: number, k: number) => (c === 0 ? '' : ` ${c < 0 ? '−' : '+'} ${Math.abs(c) === 1 ? '' : Math.abs(c)}z⁻${k === 1 ? '¹' : '²'}`);
    const num = b1 === 0 ? '1' : `(1${show(b1, 1)})`;
    return {
      prompt: [
        `A causal system has H(z) = ${num} / (1${show(a[1]!, 1)}${show(a[2]!, 2)}).`,
        ask === 'dc' ? 'Find its gain at ω = 0.' : 'Find a sample of its impulse response h[n] (h[0] is the first).',
      ],
      ask: ask === 'h2' ? 'h[2]' : ask === 'h3' ? 'h[3]' : 'DC gain H(1)',
      kind: 'number',
      value,
      tolerance: Math.max(0.0051, Math.abs(value) * 0.002),
      answer: String(Math.round(value * 10000) / 10000),
      hint:
        ask === 'dc'
          ? 'Put z = 1: H(1) = (sum of the numerator coefficients) ÷ (sum of the denominator coefficients).'
          : 'Write the difference equation y[n] = x[n] + b1 x[n−1] − a1 y[n−1] − a2 y[n−2] and run it with x = δ[n], starting from rest.',
      working: [`Difference equation: ${out.equation}.`, `h[0…3] = ${out.impulse.map((v) => Math.round(v * 10000) / 10000).join(', ')}.`, `Poles ${out.polesText.join(', ')}; DC gain ${out.dcGain === null ? 'unbounded' : Math.round(out.dcGain * 10000) / 10000}.`],
    };
  },
  taylor(r) {
    const fn = pick(r, ['exp', 'sin', 'cos', 'ln', 'geom'] as const);
    const n = int(r, 2, 4);
    const x = pick(r, [0.1, 0.2, 0.3, 0.4, 0.5] as const);
    const out = solveTaylor({ fn, a: 0, n, x });
    const name = TAYLOR_FUNCTIONS.find((f) => f.id === fn)!.name;
    const nonzero = out.terms.filter((t) => t.k >= 1 && t.coefficient !== 0);
    const ask = pick(r, ['value', 'coef'] as const);
    const term = pick(r, nonzero);
    const value = ask === 'value' ? out.approx : term.coefficient;
    const sub = (k: number) => '₀₁₂₃₄₅₆₇₈₉'[k];
    return {
      prompt: [
        `Take the Maclaurin polynomial (Taylor polynomial about a = 0) of order ${n} for f(x) = ${name}.`,
        ask === 'value' ? `Find P${sub(n)}(${x}).` : `Find the coefficient of x^${term.k}.`,
      ],
      ask: ask === 'value' ? `P${sub(n)}(${x})` : `coefficient of x^${term.k}`,
      kind: 'number',
      value,
      tolerance: Math.max(0.00051, Math.abs(value) * 0.001),
      answer: String(Math.round(value * 10000) / 10000),
      hint: 'Pₙ(x) = f(a) + f′(a)(x − a) + f″(a)(x − a)²/2! + … + f⁽ⁿ⁾(a)(x − a)ⁿ/n!: the coefficient of (x − a)ᵏ is f⁽ᵏ⁾(a)/k!.',
      working: [`Pₙ(x) = ${out.polynomial}.`, ...out.terms.map((t) => `k = ${t.k}: f⁽ᵏ⁾(0) = ${Math.round(t.derivative * 10000) / 10000}, coefficient ${Math.round(t.coefficient * 10000) / 10000}, term ${Math.round(t.term * 1e6) / 1e6}.`), `Sum P(${x}) = ${Math.round(out.approx * 1e6) / 1e6}; the true value is ${Math.round(out.exact * 1e6) / 1e6}.`],
    };
  },
  buckling(r) {
    for (;;) {
      const end = pick(r, BUCKLING_ENDS);
      const d = pick(r, [40, 50, 60, 80, 100] as const);
      const length = pick(r, [1.5, 2, 2.5, 3, 4] as const);
      const out = solveBuckling({ ends: end.id, section: 'solid', length, d1: d, d2: 0, modulus: 200, crushing: 320, rankine: 7500, safety: 3 });
      if (!out.eulerValid) continue;
      const ask = pick(r, ['euler', 'euler', 'slender', 'rankine'] as const);
      const value = ask === 'euler' ? out.euler : ask === 'slender' ? out.slenderness : out.rankineLoad;
      return {
        prompt: [
          `A solid round steel column, ${d} mm in diameter and ${length} m long, has ${end.name.toLowerCase()}. Take E = 200 GPa, σc = 320 MPa and the Rankine constant a = 1/7500.`,
          ask === 'euler' ? "What is Euler's crippling load, in kN?" : ask === 'slender' ? 'What is its slenderness ratio Le/k?' : 'What is the Rankine crippling load, in kN?',
        ],
        ask: ask === 'euler' ? 'Euler load (kN)' : ask === 'slender' ? 'Slenderness ratio' : 'Rankine load (kN)',
        kind: 'number',
        value,
        tolerance: Math.max(0.011, value * 0.006),
        answer: String(Number(value.toPrecision(4))),
        hint:
          ask === 'euler'
            ? `P = π²EI/Le² with I = πD⁴/64 and ${end.factorText}. Work in N and mm (E = 200,000 N/mm²), then divide by 1000.`
            : ask === 'slender'
              ? `For a solid round bar k = D/4. Effective length: ${end.factorText}.`
              : `P = σc·A/(1 + a(Le/k)²) with A = πD²/4, k = D/4 and ${end.factorText}.`,
        working: out.steps.slice(0, ask === 'rankine' ? 8 : ask === 'slender' ? 4 : 5),
      };
    }
  },
  transformer(r) {
    const rating = pick(r, [10, 25, 50, 100, 200] as const);
    const iron = Math.round(rating * pick(r, [8, 10, 12, 15] as const));
    const copper = Math.round(rating * pick(r, [12, 16, 20, 25] as const));
    const load = pick(r, [25, 50, 75, 100] as const);
    const pf = pick(r, [0.8, 0.9, 1] as const);
    const out = solveTransformer({ rating, iron, copper, load, pf, kind: pf === 1 ? 'unity' : 'lagging', reactance: 4 });
    const ask = pick(r, ['eff', 'eff', 'xmax'] as const);
    const value = ask === 'eff' ? out.efficiency : out.xMax * 100;
    return {
      prompt: [
        `A ${rating} kVA single-phase transformer has an iron loss of ${iron} W and a full-load copper loss of ${copper} W.`,
        ask === 'eff' ? `Find its efficiency at ${load}% of full load and a power factor of ${pf === 1 ? '1 (unity)' : `${pf} lagging`}, in %.` : 'At what percentage of full load is its efficiency greatest?',
      ],
      ask: ask === 'eff' ? 'Efficiency (%)' : 'Load for maximum efficiency (% of full load)',
      kind: 'number',
      value,
      tolerance: 0.011,
      answer: String(Number(value.toFixed(2))),
      hint: ask === 'eff' ? 'η = xS cos φ/(xS cos φ + Pi + x²Pcu), with x the fraction of full load and everything in watts.' : 'Efficiency is greatest when the copper loss x²Pcu equals the iron loss Pi, so x = √(Pi/Pcu).',
      working: ask === 'eff' ? out.steps.slice(0, 3) : out.steps.slice(3, 4),
    };
  },
  aircomp(r) {
    const p1 = 100;
    const stages = pick(r, [1, 2, 2, 3] as const);
    const stageRatio = pick(r, [2, 3, 4] as const);
    const p2 = p1 * Math.pow(stageRatio, stages);
    const t1 = pick(r, [17, 20, 27, 30] as const);
    const n = pick(r, [1.2, 1.25, 1.3, 1.35] as const);
    const v = pick(r, [1, 2, 4, 5] as const);
    const out = solveAircomp({ p1, p2, t1, n, v, stages, clearance: 0 });
    const asks: readonly ('power' | 'temp' | 'pmid')[] = stages > 1 ? ['power', 'temp', 'pmid'] : ['power', 'temp'];
    const ask = pick(r, asks);
    const raw = ask === 'power' ? out.power : ask === 'temp' ? out.t2K - 273.15 : out.pressures[1]!;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [
        `A ${stages === 1 ? 'single-stage' : `${stages}-stage`} reciprocating compressor draws in ${v} m³/min of air at ${p1} kPa and ${t1} °C and delivers it at ${p2} kPa. Compression follows pV^${n} = constant${stages > 1 ? ', with perfect intercooling and the least total work' : ''}.`,
      ],
      ask: ask === 'power' ? 'Power needed in kW' : ask === 'temp' ? `Delivery temperature${stages > 1 ? ' of each stage' : ''} in °C` : 'The first intermediate pressure in kPa',
      kind: 'number',
      value,
      tolerance: ask === 'temp' ? 0.15 : Math.max(0.005, Math.abs(value) * 0.003),
      answer: String(value),
      hint:
        ask === 'power'
          ? `W = N·n/(n − 1)·p1V·[(p2/p1)^((n − 1)/(N·n)) − 1] in kJ/min with N = ${stages}; divide by 60 for kW.`
          : ask === 'temp'
            ? 'T2 = T1 × (stage pressure ratio)^((n − 1)/n), in kelvin; then subtract 273.15.'
            : 'Least work needs equal stage ratios: each stage compresses by (p2/p1)^(1/N).',
      working: ask === 'power' ? [out.lines[0]!, out.lines[3]!] : ask === 'temp' ? [out.lines[0]!, out.lines[4]!] : out.lines.slice(0, 2),
    };
  },
  ffconv(r) {
    const kinds: FfKind[] = ['SR', 'JK', 'D', 'T'];
    const source = pick(r, kinds);
    const target = pick(r, kinds.filter((k) => k !== source));
    const out = solveFfconv({ source, target });
    const rows = out.rows.filter((x) => x.next !== null);
    const row = pick(r, rows);
    const k = int(r, 0, FF_INPUTS[source].length - 1);
    const name = FF_INPUTS[source][k]!;
    const values = [...out.vars.slice(0, -1).map((v, i) => `${v} = ${row.inputs[i]}`), `Q = ${row.q}`].join(', ');
    return {
      prompt: [`You are building ${target === 'SR' ? 'an' : 'a'} ${target} flip-flop from ${source === 'SR' ? 'an' : 'a'} ${source} flip-flop. In the conversion table, take the row ${values}.`],
      ask: `The ${source} input ${name} on this row (0, 1 or X)`,
      kind: 'text',
      answer: row.source[k]!,
      hint: `First find the next state the ${target} flip-flop must give on this row, then read ${name} from the ${source} excitation table for Q = ${row.q} → Q+ = ${row.next}.`,
      working: [`${target} characteristic table: with ${values} the next state is ${row.next}.`, `${source} excitation for ${row.q} → ${row.next}: ${FF_INPUTS[source].map((v, i) => `${v} = ${row.source[i]}`).join(', ')}.`, out.answer],
    };
  },
  ttest(r) {
    const kind = pick(r, ['one', 'pooled', 'paired'] as const);
    let prompt: string[];
    let fields = { mean1: '', sd1: '', n1: '', mean2: '', sd2: '', n2: '', mu0: '0', first: '', second: '' };
    if (kind === 'one') {
      const n = pick(r, [9, 16, 25] as const);
      const mu0 = pick(r, [40, 50, 100, 250] as const);
      const sd = pick(r, [3, 4.5, 6, 9] as const);
      const mean = mu0 + pick(r, [-3, -2, -1.5, 1.5, 2, 3] as const);
      fields = { ...fields, mean1: String(mean), sd1: String(sd), n1: String(n), mu0: String(mu0) };
      prompt = [`A sample of ${n} values has mean ${mean} and standard deviation s = ${sd} (divisor n − 1). The population standard deviation is unknown.`, `To test the claim that the population mean is ${mu0}, what is the test statistic t?`];
    } else if (kind === 'pooled') {
      const n1 = int(r, 6, 12);
      const n2 = int(r, 6, 12);
      const s1 = int(r, 2, 6);
      const s2 = int(r, 2, 6);
      const m2 = int(r, 40, 80);
      const m1 = m2 + pick(r, [-6, -4, -3, 3, 4, 6] as const);
      fields = { ...fields, mean1: String(m1), sd1: String(s1), n1: String(n1), mean2: String(m2), sd2: String(s2), n2: String(n2) };
      prompt = [`Two independent samples: sample 1 has n₁ = ${n1}, mean ${m1}, s₁ = ${s1}; sample 2 has n₂ = ${n2}, mean ${m2}, s₂ = ${s2}.`, 'Assuming equal population variances (pooled test), what is t for H₀: μ₁ = μ₂?'];
    } else {
      const k = int(r, 4, 6);
      const first = Array.from({ length: k }, () => int(r, 50, 90));
      let second = first.map((x) => x + int(r, -2, 6));
      if (second.every((x, i) => x - first[i]! === second[0]! - first[0]!)) second = second.map((x, i) => (i === 0 ? x + 1 : x));
      fields = { ...fields, first: first.join(' '), second: second.join(' ') };
      prompt = [`${k} students are tested before and after a course. Before: ${first.join(', ')}. After: ${second.join(', ')}.`, 'For a paired t-test of H₀: mean difference (after − before) = 0, what is t?'];
    }
    const out = solveT({ ...parseT(kind, fields).values!, tail: 'two', alpha: 0.05 });
    const value = Number(showT(out.t).replace('−', '-'));
    const pick2 = (ids: string[]) => out.lines.filter((l) => ids.includes(l.id)).map((l) => l.text);
    return {
      prompt,
      ask: 'Test statistic t',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.003),
      answer: String(value),
      hint:
        kind === 'one'
          ? 't = (x̄ − μ₀) ÷ (s/√n).'
          : kind === 'pooled'
            ? 'Pool the variances: s_p² = ((n₁ − 1)s₁² + (n₂ − 1)s₂²)/(n₁ + n₂ − 2); then t = (x̄₁ − x̄₂) ÷ (s_p·√(1/n₁ + 1/n₂)).'
            : 'Work with the differences d = after − before: t = d̄ ÷ (s_d/√n), with s_d using divisor n − 1.',
      working: pick2(['data', 'pool', 'se', 't']),
    };
  },
  joincost(r) {
    const br = pick(r, [40, 100, 200, 500, 1000] as const);
    const bs = pick(r, [80, 400, 600, 1200] as const);
    const nr = br * pick(r, [10, 20, 50] as const);
    const ns = bs * pick(r, [10, 25] as const);
    const m = pick(r, [3, 12, 22, 52] as const);
    const h = int(r, 2, 4);
    const id = pick(r, ['bnlj', 'inlj', 'hj', 'nlj'] as const);
    const out = solveJoinCost({ nr, br, ns, bs, m, h });
    const row = out.rows.find((x) => x.id === id)!;
    return {
      prompt: [
        `Relation r has ${nr.toLocaleString('en-US')} tuples in ${br} blocks and relation s has ${ns.toLocaleString('en-US')} tuples in ${bs} blocks. There are M = ${m} memory buffer blocks${id === 'inlj' ? `, and s has a B+-tree index of height ${h} on the join attribute (each tuple of r matches one tuple of s)` : ''}.`,
        `With r as the outer relation${id === 'hj' ? ' (probe) and s as the build relation' : ''}, how many block transfers does the ${row.name.toLowerCase()} of r and s need${id === 'nlj' ? ' in the worst case' : ''}?`,
      ],
      ask: 'Block transfers',
      kind: 'number',
      value: row.cost,
      tolerance: 0.5,
      answer: String(row.cost),
      hint:
        id === 'nlj'
          ? 'Worst case: for every tuple of r the whole of s is read: n_r × b_s + b_r.'
          : id === 'bnlj'
            ? 'Read r in chunks of M − 2 blocks and scan s once per chunk: ⌈b_r/(M − 2)⌉ × b_s + b_r (or b_r + b_s if one relation fits in memory).'
            : id === 'inlj'
              ? 'Read r once; each tuple of r costs one index lookup of h levels plus one block for the record: b_r + n_r × (h + 1).'
              : 'If ⌈b_s/M⌉ partitions fit in M − 1 buffers, partitioning reads and writes both relations and the build/probe reads them again: 3(b_r + b_s).',
      working: [out.lines[0]!, `${row.name}: ${row.formula} = ${row.cost.toLocaleString('en-US')} block transfers.`],
    };
  },
  pda(r) {
    const machines = [
      { lang: 'aⁿbⁿ (n ≥ 1)', rules: 'q0 a Z -> q0 AZ; q0 a A -> q0 AA; q0 b A -> q1 e; q1 b A -> q1 e; q1 e Z -> qf Z', mode: 'final' as const, make: (n: number) => 'a'.repeat(n) + 'b'.repeat(n) },
      { lang: 'aⁿb²ⁿ (n ≥ 1)', rules: 'q0 a Z -> q0 AAZ; q0 a A -> q0 AAA; q0 b A -> q1 e; q1 b A -> q1 e; q1 e Z -> qf Z', mode: 'final' as const, make: (n: number) => 'a'.repeat(n) + 'b'.repeat(2 * n) },
      { lang: 'balanced parentheses', rules: 'q ( Z -> q XZ; q ( X -> q XX; q ) X -> q e; q e Z -> q e', mode: 'empty' as const, make: (n: number) => pick(r, ['(())', '()()', '(()())', '((()))', '()(())', '(())()'].filter((w) => w.length >= 2 * Math.min(n, 2))) },
    ];
    const m = pick(r, machines);
    const pda = parsePda(m.rules, 'Z', 'qf', m.mode).pda!;
    const w = m.make(int(r, 2, 4));
    const k = int(r, 1, w.length - 1);
    const out = runPda(pda, w);
    const at = out.path.find((st) => (st.rest === 'ε' ? 0 : st.rest.length) === w.length - k)!;
    return {
      prompt: [`This PDA for ${m.lang} starts in state ${pda.start} with Z on the stack and accepts by ${m.mode === 'final' ? 'final state qf' : 'empty stack'}:`, ...m.rules.split('; ').map((x) => x.replace(' e ', ' ε ').replace(/ e$/, ' ε')), `It reads "${w}". What is on the stack, top first, just after it reads the first ${k} symbol${k === 1 ? '' : 's'} ("${w.slice(0, k)}")?`],
      ask: 'Stack contents, top first (ε if empty)',
      kind: 'text',
      answer: at.stack,
      hint: 'Each move pops the top symbol and pushes the string on the right, its first character becoming the new top. Follow the moves one input symbol at a time.',
      working: out.path.slice(0, out.path.indexOf(at) + 1).map((st) => `${st.rule ? `${st.rule}: ` : 'Start: '}state ${st.state}, unread ${st.rest}, stack ${st.stack}`),
    };
  },
  zgroup(r) {
    const op = pick(r, ['add', 'mul'] as const);
    const n = op === 'add' ? pick(r, [12, 15, 18, 20, 24, 30] as const) : pick(r, [7, 9, 10, 11, 13, 14, 15, 16, 17, 21] as const);
    const choices = Array.from({ length: n - 1 }, (_, i) => i + 1).filter((x) => op === 'add' || gcdZg(x, n) === 1);
    const a = pick(r, choices);
    const out = solveZGroup({ n, op, a });
    const order = out.powers.length;
    return {
      prompt: [`In the group ${zgName(n, op)} (the integers mod ${n}${op === 'mul' ? ` coprime to ${n}, under multiplication` : ', under addition'}), what is the order of the element ${a}?`],
      ask: `Order of ${a}`,
      kind: 'number',
      value: order,
      tolerance: 0,
      answer: String(order),
      hint: op === 'add' ? `The order is the smallest k with k·${a} ≡ 0 (mod ${n}); it equals ${n}/gcd(${a}, ${n}).` : `Multiply by ${a} again and again mod ${n} until you reach 1; count the steps. The answer divides φ(${n}) = ${out.size}.`,
      working: [out.lines[4]!],
    };
  },
  opcodes(r) {
    const a = pick(r, [4, 5, 6, 8] as const);
    const w = pick(r, [2 * a + 3, 2 * a + 4, 3 * a + 2] as const);
    const three = w > 3 * a;
    const topBits = three ? w - 3 * a : w - 2 * a;
    const nTop = int(r, 1, 2 ** topBits - 1);
    const counts = three ? [String(nTop), '', '', ''] : ['0', String(nTop), '', ''];
    const out = solveOpcodes(parseOpcodes(String(w), String(a), counts).values!);
    const next = out.levels[1]!;
    return {
      prompt: [`A processor has ${w}-bit instructions and ${a}-bit address fields, and uses expanding opcodes. There are ${nTop} ${three ? 'three' : 'two'}-address instructions.`, `What is the largest number of ${three ? 'two' : 'one'}-address instructions it can also have?`],
      ask: `Most ${three ? 'two' : 'one'}-address instructions`,
      kind: 'number',
      value: Number(next.used),
      tolerance: 0,
      answer: String(next.used),
      hint: `The ${three ? 'three' : 'two'}-address opcode has ${topBits} bits, so 2^${topBits} codes; each unused one can be extended by another ${a}-bit field into 2^${a} codes.`,
      working: out.lines.slice(1, 3),
    };
  },
  icocomo(r) {
    const mode = pick(r, IC_MODES);
    const kloc = pick(r, [8, 12, 20, 32, 45, 60, 100] as const);
    const ratings = { ...IC_NOMINAL };
    const pool = [...IC_DRIVERS];
    const drivers = [0, 1, 2].map(() => pool.splice(int(r, 0, pool.length - 1), 1)[0]!);
    for (const d of drivers) {
      const options = IC_RATINGS.filter((x, k) => d.m[k] !== null && x.id !== 'N');
      ratings[d.id] = pick(r, options).id as IcRating;
    }
    const out = solveICocomo({ kloc, mode: mode.id, ratings });
    const value = Number(out.effort.toPrecision(4));
    return {
      prompt: [
        `A ${mode.name.toLowerCase()} project of ${kloc} KLOC is estimated with intermediate COCOMO (a = ${mode.a}, b = ${mode.b}).`,
        `All cost drivers are nominal except: ${drivers.map((d) => `${d.name} (${d.id}) ${IC_RATINGS.find((x) => x.id === ratings[d.id])!.name.toLowerCase()}, multiplier ${d.m[IC_RATINGS.findIndex((x) => x.id === ratings[d.id])]}`).join('; ')}.`,
        'What is the effort in person-months?',
      ],
      ask: 'Effort in person-months',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, value * 0.005),
      answer: String(value),
      hint: 'Nominal effort a·KLOC^b, then multiply by the EAF, the product of the cost-driver multipliers.',
      working: out.lines.slice(0, 3),
    };
  },
  thincyl(r) {
    const p = pick(r, [0.8, 1, 1.2, 1.5, 2, 2.5, 3] as const);
    const d = pick(r, [500, 600, 800, 1000, 1200, 1500] as const);
    const t = pick(r, [6, 8, 10, 12, 15] as const);
    const length = pick(r, [2, 3, 4, 5] as const);
    const out = solveThin({ shape: 'cylinder', pressure: p, diameter: d, thickness: t, length, modulus: 200, poisson: 0.3, allowable: 120, etaL: 1, etaC: 1 });
    const ask = pick(r, ['hoop', 'long', 'dd', 'treq'] as const);
    const value = ask === 'hoop' ? out.hoop : ask === 'long' ? out.longitudinal : ask === 'dd' ? out.dDiameter : out.tRequired;
    return {
      prompt: [
        ask === 'treq'
          ? `A seamless thin cylindrical shell of internal diameter ${d} mm must hold an internal pressure of ${p} MPa.`
          : `A seamless thin steel cylinder, ${d} mm internal diameter, ${t} mm thick and ${length} m long, holds an internal pressure of ${p} MPa. Take E = 200 GPa and Poisson's ratio 0.3.`,
        ask === 'hoop'
          ? 'What is the hoop (circumferential) stress, in MPa?'
          : ask === 'long'
            ? 'What is the longitudinal stress, in MPa?'
            : ask === 'dd'
              ? 'By how much does the diameter increase, in mm?'
              : 'What is the least wall thickness, in mm, if the stress must not exceed 120 MPa?',
      ],
      ask: ask === 'hoop' ? 'Hoop stress (MPa)' : ask === 'long' ? 'Longitudinal stress (MPa)' : ask === 'dd' ? 'Increase in diameter (mm)' : 'Thickness (mm)',
      kind: 'number',
      value,
      tolerance: Math.max(ask === 'dd' ? 0.0011 : 0.011, value * 0.005),
      answer: String(Number(value.toPrecision(4))),
      hint:
        ask === 'hoop'
          ? 'σh = pd/(2t).'
          : ask === 'long'
            ? 'σl = pd/(4t): half the hoop stress.'
            : ask === 'dd'
              ? 'εh = (σh − νσl)/E with σh = pd/2t and σl = pd/4t, then δd = εh·d. Work in N and mm (E = 200,000 N/mm²).'
              : 'The hoop stress is the larger one, so t = pd/(2σ).',
      working: ask === 'treq' ? [out.steps[5]!] : ask === 'dd' ? [out.steps[1]!, out.steps[2]!, out.steps[3]!, out.steps[7]!] : [out.steps[ask === 'hoop' ? 1 : 2]!],
    };
  },
  recovery(r) {
    for (;;) {
      // A strict log: T1 commits before the checkpoint, T2 is running at it, T3 and T4 start after.
      const v = { A: int(r, 10, 99) * 10, B: int(r, 10, 99) * 10, C: int(r, 10, 99) * 10, D: int(r, 10, 99) * 10 };
      const w = (tx: string, item: keyof typeof v) => {
        const old = v[item];
        v[item] = old + pick(r, [-50, -30, -20, 20, 40, 50, 100]);
        return `${tx} ${item} ${old} ${v[item]}`;
      };
      const lines = ['T1 start', w('T1', 'A'), 'T2 start', w('T2', 'B'), 'T1 commit', 'checkpoint T2', w('T2', 'C'), 'T3 start', w('T3', 'A')];
      const t2 = pick(r, ['commit', 'none'] as const);
      const t3 = pick(r, ['commit', 'none'] as const);
      if (t2 === 'commit') lines.push('T2 commit');
      lines.push('T4 start', w('T4', 'D'));
      if (t3 === 'commit') lines.push('T3 commit');
      if (r() < 0.5) lines.push('T4 commit');
      const mode = pick(r, ['immediate', 'immediate', 'deferred'] as const);
      const out = solveRecovery(parseRecovery(mode, lines.join('\n')).values!);
      const ask = pick(r, ['A', 'B', 'C', 'D', 'count'] as const);
      if (ask === 'count' && mode === 'deferred') continue;
      const value = ask === 'count' ? out.undo.length : out.finals.find((f) => f.item === ask)!.value;
      return {
        prompt: [
          `The system crashes just after the last record of this log (${mode === 'immediate' ? 'immediate' : 'deferred'} database modification; records are <T, item, old, new>):`,
          lines.map((l) => l.replace(/^(T\d) (\w) (-?\d+) (-?\d+)$/, '<$1, $2, $3, $4>').replace(/^(T\d) (start|commit)$/, '<$1 $2>').replace(/^checkpoint (.*)$/, '<checkpoint {$1}>')).join('  '),
          ask === 'count' ? 'How many transactions must be undone?' : `What is the value of ${ask} after recovery?`,
        ],
        ask: ask === 'count' ? 'Transactions undone' : `Value of ${ask}`,
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint:
          mode === 'immediate'
            ? 'Committed after the checkpoint: redo. No commit: undo (restore the old value), going backwards from the crash. Finished before the checkpoint: nothing to do.'
            : 'Deferred update: only committed transactions ever wrote to the database, so redo them and ignore the rest.',
        working: [out.answer, ...out.ops.map((o) => o.text)],
      };
    }
  },
  ucp(r) {
    const actors: [number, number, number] = [int(r, 0, 3), int(r, 0, 3), int(r, 1, 4)];
    const useCases = Array.from({ length: int(r, 4, 8) }, () => int(r, 1, 10));
    // Random ratings; the question states the weighted sums TFactor and EFactor.
    const tech = Array.from({ length: 13 }, () => int(r, 1, 5));
    const env = Array.from({ length: 8 }, () => int(r, 0, 5));
    const hours = pick(r, [20, 20, 28] as const);
    const out = solveUcp({ actors, useCases, tech, env, hours });
    const ask = pick(r, ['ucp', 'ucp', 'uucp', 'effort'] as const);
    const value = ask === 'ucp' ? out.ucp : ask === 'uucp' ? out.uucp : out.effort;
    return {
      prompt: [
        `A system has ${actors[0]} simple, ${actors[1]} average and ${actors[2]} complex actors, and ${useCases.length} use cases with ${useCases.join(', ')} transactions.`,
        ask === 'uucp' ? 'What is the unadjusted use case points total UUCP?' : `The technical factors give TFactor = ${showUcp(out.tFactor)} and the environmental factors EFactor = ${showUcp(out.eFactor)}.${ask === 'effort' ? ` Take ${hours} person-hours per use case point.` : ''}`,
        ...(ask === 'uucp' ? [] : [ask === 'ucp' ? 'How many use case points (UCP) is it?' : 'What is the effort in person-hours?']),
      ],
      ask: ask === 'ucp' ? 'Use case points' : ask === 'uucp' ? 'UUCP' : 'Effort (person-hours)',
      kind: 'number',
      value,
      tolerance: ask === 'uucp' ? 0 : Math.max(0.05, value * 0.005),
      answer: String(Number(value.toPrecision(ask === 'uucp' ? 6 : 4))),
      hint: 'Actors weigh 1, 2, 3; use cases weigh 5 (up to 3 transactions), 10 (4 to 7) or 15 (8 or more). TCF = 0.6 + 0.01 × TFactor, ECF = 1.4 − 0.03 × EFactor, UCP = UUCP × TCF × ECF.',
      working: out.steps.slice(0, ask === 'uucp' ? 3 : ask === 'ucp' ? 6 : 7),
    };
  },
  aliasing(r) {
    const unit = pick(r, ['Hz', 'kHz'] as const);
    const fs = pick(r, [8, 10, 12, 16, 20, 40, 44, 48] as const);
    const ask = pick(r, ['alias', 'alias', 'alias', 'nyquist'] as const);
    if (ask === 'nyquist') {
      const f1 = int(r, 1, 9) * 100;
      const f2 = f1 + int(r, 1, 9) * 100;
      const out = solveAlias({ freqs: [f1, f2], fs: 1000, unit: 'Hz' });
      return {
        prompt: [`x(t) = 3 cos(${2 * f1}πt) + sin(${2 * f2}πt), with t in seconds.`, 'What is its Nyquist rate, in Hz?'],
        ask: 'Nyquist rate (Hz)',
        kind: 'number',
        value: out.nyquistRate,
        tolerance: 0,
        answer: String(out.nyquistRate),
        hint: 'cos(2πft) has frequency f, so read f from each term (ω/2π). The Nyquist rate is twice the highest frequency.',
        working: [out.steps[0]!],
      };
    }
    const f = Number((fs / 2 + int(r, 1, 3 * fs)).toFixed(0));
    const out = solveAlias({ freqs: [f], fs, unit });
    const value = out.components[0]!.alias;
    return {
      prompt: [`A ${f} ${unit} cosine is sampled at ${fs} ${unit}.`, `At what frequency, between 0 and ${fs / 2} ${unit}, does it appear after sampling?`],
      ask: `Apparent frequency (${unit})`,
      kind: 'number',
      value,
      tolerance: 0.001,
      answer: String(value),
      hint: 'Subtract the nearest whole multiple of fs and take the size: fa = |f − k·fs|.',
      working: out.steps.slice(0, 2),
    };
  },
  stardelta(r) {
    const ask = pick(r, ['star', 'delta', 'bridge', 'bridge'] as const);
    if (ask !== 'bridge') {
      const v = [int(r, 1, 12) * 5, int(r, 1, 12) * 5, int(r, 1, 12) * 5];
      const out = solveStarDelta({ mode: ask === 'star' ? 'd2y' : 'y2d', r: v, volts: 0 });
      const which = int(r, 0, 2);
      const names = ask === 'star' ? ['Ra', 'Rb', 'Rc'] : ['Rab', 'Rbc', 'Rca'];
      const value = out.out[which]!;
      return {
        prompt: [
          ask === 'star' ? `A delta has Rab = ${v[0]} Ω, Rbc = ${v[1]} Ω and Rca = ${v[2]} Ω.` : `A star has arms Ra = ${v[0]} Ω, Rb = ${v[1]} Ω and Rc = ${v[2]} Ω.`,
          `What is ${names[which]} of the equivalent ${ask === 'star' ? 'star' : 'delta'}, in ohms?`,
        ],
        ask: `${names[which]} (Ω)`,
        kind: 'number',
        value,
        tolerance: Math.max(0.011, value * 0.003),
        answer: String(Number(value.toPrecision(4))),
        hint: ask === 'star' ? 'Star arm = product of the two delta sides meeting at that terminal ÷ the sum of all three.' : 'Delta side = (RaRb + RbRc + RcRa) ÷ the star arm opposite that side.',
        working: out.steps,
      };
    }
    const rs = Array.from({ length: 5 }, () => int(r, 1, 10) * 2);
    const out = solveStarDelta({ mode: 'bridge', r: rs, volts: 0 });
    const value = out.bridge!.req;
    return {
      prompt: [`A bridge has R1 = ${rs[0]} Ω (A–C), R2 = ${rs[1]} Ω (A–D), R3 = ${rs[2]} Ω (C–B), R4 = ${rs[3]} Ω (D–B) and R5 = ${rs[4]} Ω across C–D.`, 'What is the resistance between A and B, in ohms?'],
      ask: 'R_AB (Ω)',
      kind: 'number',
      value,
      tolerance: Math.max(0.011, value * 0.003),
      answer: String(Number(value.toPrecision(4))),
      hint: 'If R1·R4 = R2·R3 the bridge is balanced and R5 can be removed. Otherwise turn the delta R1, R5, R2 into a star and combine in series and parallel.',
      working: out.steps,
    };
  },
  ripple(r) {
    const N = pick(r, [5, 6, 10, 12, 16, 20, 24, 32, 50, 60, 100] as const);
    const tpd = pick(r, [5, 8, 10, 12, 20, 25] as const);
    const clock = pick(r, [60, 100, 120, 200, 240, 480, 1000] as const);
    const out = solveRipple({ modulus: N, clock, tpd });
    const ask = pick(r, ['ff', 'fmax', 'fmax', 'msb'] as const);
    const value = ask === 'ff' ? out.flipflops : ask === 'fmax' ? out.fmaxMHz : out.msbFreq;
    return {
      prompt: [
        `A mod-${N} ripple (asynchronous) up counter is built from flip-flops with a propagation delay of ${tpd} ns and driven by a ${clock} kHz clock.`,
        ask === 'ff' ? 'How many flip-flops does it need?' : ask === 'fmax' ? 'What is the largest clock frequency it can use, in MHz?' : 'What is the frequency at the output of the last flip-flop, in kHz?',
      ],
      ask: ask === 'ff' ? 'Flip-flops' : ask === 'fmax' ? 'fmax (MHz)' : 'Output frequency (kHz)',
      kind: 'number',
      value,
      tolerance: ask === 'ff' ? 0 : Math.max(0.011, value * 0.003),
      answer: String(Number(value.toPrecision(4))),
      hint: ask === 'ff' ? 'The smallest n with 2ⁿ ≥ N.' : ask === 'fmax' ? 'Worst case the change ripples through all n flip-flops: fmax = 1/(n·tpd).' : 'A mod-N counter divides the clock by N.',
      working: out.steps.filter((_, i) => i === 0 || (ask === 'fmax' && (i === 2 || i === 3)) || (ask === 'msb' && i === 4)),
    };
  },
  anova(r) {
    const k = pick(r, [2, 3, 3, 4] as const);
    const groups = Array.from({ length: k }, () => {
      const centre = int(r, 4, 12);
      return Array.from({ length: 4 }, () => centre + int(r, -3, 3));
    });
    // Each group needs some spread, or there is no variation within groups.
    for (const g of groups) if (g.every((v) => v === g[0])) g[0]! += 1;
    const out = solveAnova({ names: ['A', 'B', 'C', 'D'].slice(0, k), groups, alpha: 0.05 });
    const ask = pick(r, ['f', 'f', 'ssb', 'msw'] as const);
    const value = ask === 'f' ? out.f : ask === 'ssb' ? out.ssb : out.msw;
    return {
      prompt: [
        `Four students each from ${k} colleges score: ${groups.map((g, i) => `${'ABCD'[i]}: ${g.join(', ')}`).join('; ')}.`,
        ask === 'f' ? 'In a one-way ANOVA of these scores, what is F?' : ask === 'ssb' ? 'What is the sum of squares between groups (SSB)?' : 'What is the mean square within groups (MSW)?',
      ],
      ask: ask === 'f' ? 'F' : ask === 'ssb' ? 'SSB' : 'MSW',
      kind: 'number',
      value,
      tolerance: Math.max(0.011, Math.abs(value) * 0.003),
      answer: String(Number(value.toPrecision(4))),
      hint: ask === 'ssb' ? 'SSB = Σ nᵢ(x̄ᵢ − x̄)² using each group mean and the grand mean.' : ask === 'msw' ? 'MSW = SSW/(N − k), where SSW adds the squared distances of each value from its own group mean.' : 'F = MSB/MSW with MSB = SSB/(k − 1) and MSW = SSW/(N − k).',
      working: out.lines.filter((l) => ['means', 'grand', 'ssb', 'ssw', 'ms', 'f'].includes(l.id)).map((l) => l.text),
    };
  },
  iterative(r) {
    const sol = [int(r, -3, 3), int(r, -3, 3), int(r, -3, 3)];
    const a = [0, 1, 2].map((i) => {
      const row = [0, 1, 2].map(() => int(r, -3, 3));
      row[i] = (Math.abs(row[(i + 1) % 3]!) + Math.abs(row[(i + 2) % 3]!) + int(r, 2, 8)) * (r() < 0.8 ? 1 : -1);
      return row;
    });
    const b = a.map((row) => row.reduce((s, c, j) => s + c * sol[j]!, 0));
    const out = solveIter({ a, b, tol: 0.001 });
    const method = pick(r, ['jacobi', 'seidel'] as const);
    const which = pick(r, [1, 2] as const);
    const value = (method === 'jacobi' ? out.jacobi : out.seidel).rows[1]![which]!;
    const term = (c: number, v: string, first: boolean) => (c === 0 ? '' : `${c < 0 ? (first ? '−' : ' − ') : first ? '' : ' + '}${Math.abs(c) === 1 ? '' : Math.abs(c)}${v}`);
    const eq = (row: number[], rhs: number) => {
      let text = '';
      row.forEach((c, j) => (text += term(c, 'xyz'[j]!, text === '')));
      return `${text} = ${String(rhs).replace('-', '−')}`;
    };
    return {
      prompt: [`Solve ${a.map((row, i) => eq(row, b[i]!)).join(', ')} by ${method === 'jacobi' ? 'Jacobi' : 'Gauss–Seidel'} iteration, starting from x = y = z = 0.`, `What is ${'xyz'[which]} after the first iteration?`],
      ask: `${'xyz'[which]} after iteration 1`,
      kind: 'number',
      value,
      tolerance: Math.max(0.0011, Math.abs(value) * 0.003),
      answer: String(Number(value.toPrecision(4))),
      hint: method === 'jacobi' ? 'Jacobi uses only the old values (all 0 here): each unknown is its right-hand side divided by its diagonal coefficient.' : 'Gauss–Seidel uses each new value as soon as it is found: find x first, then use it for y, then x and y for z.',
      working: [...out.formulas, `${method === 'jacobi' ? 'Jacobi' : 'Gauss–Seidel'} iteration 1: ${(method === 'jacobi' ? out.jacobi : out.seidel).rows[1]!.map((v, i) => `${'xyz'[i]} = ${String(Number(v.toPrecision(4))).replace('-', '−')}`).join(', ')}`],
    };
  },
  jet(r) {
    const shape = pick(r, ['flat', 'curved'] as const);
    const motion = pick(r, ['still', 'single', 'series'] as const);
    const d = pick(r, [25, 40, 50, 60, 75, 100] as const);
    const v = int(r, 10, 40);
    const u = motion === 'still' ? 0 : int(r, 2, Math.floor(v * 0.7));
    const angle = shape === 'flat' ? 90 : pick(r, [120, 150, 160, 165, 180] as const);
    const out = solveJet({ shape, motion, d, v, u, angle, rho: 1000 });
    const ask = motion === 'still' ? 'force' : pick(r, ['force', 'eff'] as const);
    const value = ask === 'force' ? out.force : out.efficiency * 100;
    const target = shape === 'flat' ? 'a flat plate held normal to it' : `a curved vane that turns it through ${angle}°`;
    const moving = motion === 'still' ? `${target}, held still` : motion === 'single' ? `${target}, moving away at ${u} m/s` : `a series of ${shape === 'flat' ? 'flat plates held normal to it' : `curved vanes that each turn it through ${angle}°`} on a wheel, moving at ${u} m/s`;
    return {
      prompt: [`A water jet ${d} mm in diameter with a velocity of ${v} m/s strikes ${moving}. Take ρ = 1000 kg/m³.`, ask === 'force' ? 'What is the force on it in the direction of the jet, in newtons?' : 'What is the efficiency, in per cent?'],
      ask: ask === 'force' ? 'Force (N)' : 'Efficiency (%)',
      kind: 'number',
      value,
      tolerance: Math.max(0.011, Math.abs(value) * 0.004),
      answer: String(Number(value.toPrecision(4))),
      hint: motion === 'single' ? 'A single plate moving away receives ρa(V − u) kg/s; F = ρa(V − u)²(1 − cos θ), where θ is the angle the jet is turned through.' : motion === 'series' ? 'A series of plates receives the whole jet, ρaV kg/s; F = ρaV(V − u)(1 − cos θ) and η = Fu ÷ ½ρaV³.' : 'F = ρaV²(1 − cos θ), where θ is the angle the jet is turned through (90° for a flat plate).',
      working: out.steps,
    };
  },
  iotransfer(r) {
    const mb = r() < 0.5;
    const rateValue = mb ? pick(r, [1, 2, 4, 5, 8, 10, 20] as const) : pick(r, [20, 40, 50, 100, 200, 500] as const);
    const clock = pick(r, [100, 200, 250, 500, 1000, 2000] as const);
    const unitBytes = pick(r, [1, 2, 4, 8, 16] as const);
    const cyclesPoll = pick(r, [100, 200, 300, 400, 500] as const);
    const cyclesInterrupt = pick(r, [200, 300, 500, 800, 1000] as const);
    const blockKB = pick(r, [2, 4, 8, 16, 32] as const);
    const cyclesDma = pick(r, [1000, 1500, 2000, 3000] as const);
    const out = solveIo({ rate: rateValue * (mb ? 1e6 : 1e3), unit: mb ? 'MB' : 'kB', clockMHz: clock, unitBytes, cyclesPoll, cyclesInterrupt, blockKB, cyclesDma });
    const k = pick(r, [0, 1, 2] as const);
    const m = out.methods[k]!;
    const value = m.share * 100;
    return {
      prompt: [
        `A device sends data at ${rateValue} ${mb ? 'MB' : 'kB'}/s (decimal units) to a ${clock} MHz processor.`,
        k === 0
          ? `It is polled, each poll moving ${unitBytes} byte${unitBytes === 1 ? '' : 's'} and costing ${cyclesPoll} cycles, and no data may be missed.`
          : k === 1
            ? `Each interrupt moves ${unitBytes} byte${unitBytes === 1 ? '' : 's'} and costs ${cyclesInterrupt} cycles.`
            : `It uses DMA with ${blockKB} kB blocks; each block costs the CPU ${cyclesDma} cycles to set up and finish.`,
        'What percentage of the CPU time does the transfer take?',
      ],
      ask: 'CPU time (%)',
      kind: 'number',
      value,
      tolerance: Math.abs(value) * 0.004,
      answer: String(Number(value.toPrecision(4))),
      hint: k === 2 ? 'Blocks per second = rate ÷ block size; CPU share = blocks per second × cycles per block ÷ clock rate.' : 'Transfers per second = rate ÷ bytes per transfer; CPU share = transfers per second × cycles each ÷ clock rate.',
      working: [m.line],
    };
  },
  boxes(r) {
    const objects = pick(r, ['distinct', 'identical'] as const);
    const boxes = pick(r, ['distinct', 'identical'] as const);
    const nonEmpty = r() < 0.5;
    const n = int(r, 4, 9);
    const k = int(r, 2, Math.min(4, n));
    const out = solveBoxes({ n, k, objects, boxes, nonEmpty });
    const things = objects === 'distinct' ? pick(r, ['different books', 'different students', 'numbered balls'] as const) : pick(r, ['identical chocolates', 'identical coins', 'identical balls'] as const);
    const places = boxes === 'distinct' ? pick(r, ['different shelves', 'different rooms', 'labelled boxes'] as const) : pick(r, ['identical bags', 'unlabelled boxes', 'identical baskets'] as const);
    return {
      prompt: [`In how many ways can ${n} ${things} be put into ${k} ${places}${nonEmpty ? ' so that none is left empty' : ' (some may be left empty)'}?`, 'Only which objects go together, and where, matters; order inside a box does not.'],
      ask: 'Number of ways',
      kind: 'number',
      value: Number(out.count),
      tolerance: 0,
      answer: out.count.toString(),
      hint: objects === 'distinct' ? (boxes === 'distinct' ? 'Different objects, different boxes: kⁿ, or k!·S(n, k) when no box may be empty.' : 'Different objects, identical boxes: Stirling numbers of the second kind S(n, j).') : boxes === 'distinct' ? 'Identical objects, different boxes: stars and bars, C(n + k − 1, k − 1), or C(n − 1, k − 1) with no box empty.' : 'Identical objects, identical boxes: count the partitions of n into at most (or exactly) k parts.',
      working: [out.formula + ` = ${out.count.toString()}`, out.why],
    };
  },
  slr(r) {
    const ids = int(r, 2, 4);
    const tokens: string[] = ['id'];
    for (let i = 1; i < ids; i++) tokens.push(pick(r, ['+', '*'] as const), 'id');
    if (ids >= 3 && r() < 0.5) {
      // Bracket the first two operands.
      tokens.splice(0, 3, '(', tokens[0]!, tokens[1]!, tokens[2]!, ')');
    }
    const out = solveSlr(parseSlr('E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id', tokens.join(' ')).values!);
    const rows = out.parse!.rows;
    const ask = pick(r, ['reduce', 'shift'] as const);
    const value = rows.filter((x) => x.action.startsWith(ask === 'reduce' ? 'Reduce' : 'Shift')).length;
    return {
      prompt: ['An SLR(1) parser for E → E + T | T, T → T * F | F, F → ( E ) | id parses', tokens.join(' '), ask === 'reduce' ? 'How many reductions does it make before it accepts?' : 'How many shifts does it make before it accepts?'],
      ask: ask === 'reduce' ? 'Reductions' : 'Shifts',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: ask === 'reduce' ? 'Every id is reduced to F, then T (and E when it starts a sum); every + T and T * F and ( E ) is one more reduction.' : 'A shift-reduce parser shifts every input symbol exactly once.',
      working: rows.map((x) => `${x.stack}  |  ${x.input}  |  ${x.action}`),
    };
  },
  rtsched(r) {
    const periods = [4, 5, 6, 8, 10, 12, 15, 20] as const;
    let tasks = [{ name: 'T1', c: 1, t: 4 }, { name: 'T2', c: 2, t: 6 }, { name: 'T3', c: 3, t: 12 }];
    for (let tries = 0; tries < 40; tries++) {
      const cand = [0, 1, 2].map((i) => {
        const t = pick(r, periods);
        return { name: `T${i + 1}`, c: int(r, 1, Math.max(1, Math.floor(t / 3))), t };
      });
      const out = solveRtSched({ policy: 'rm', tasks: cand });
      if (out.utilisation <= 1 && out.rmSchedulable && out.hyperperiod <= 120) {
        tasks = cand;
        break;
      }
    }
    const out = solveRtSched({ policy: 'rm', tasks });
    const askResponse = r() < 0.5;
    const low = out.rmOrder.at(-1)!;
    const list = tasks.map((k) => `${k.name} (C = ${k.c}, T = ${k.t})`).join(', ');
    const value = askResponse ? out.responses[low]!.response! : out.utilisation;
    return {
      prompt: askResponse
        ? [`Periodic tasks ${list} run under rate-monotonic scheduling, all released at t = 0, with deadlines equal to their periods.`, `What is the worst-case response time of ${tasks[low]!.name}, the lowest-priority task?`]
        : [`Periodic tasks ${list} share one processor, with deadlines equal to their periods.`, 'What is the total processor utilisation U = Σ C/T (as a decimal)?'],
      ask: askResponse ? `Response time of ${tasks[low]!.name}` : 'Utilisation U',
      kind: 'number',
      value,
      tolerance: askResponse ? 0.01 : 0.0006,
      answer: askResponse ? String(value) : String(Number(value.toPrecision(4))),
      hint: askResponse ? 'Iterate R = C + Σ ⌈R / Tj⌉ · Cj over the higher-priority tasks until R stops changing.' : 'Add C ÷ T for every task.',
      working: askResponse ? [out.lines[3]!, out.lines[4 + out.rmOrder.indexOf(low)]!] : [out.lines[0]!],
    };
  },
  pca(r) {
    let pts: [number, number][] = [];
    for (let tries = 0; tries < 40; tries++) {
      const n = pick(r, [4, 5] as const);
      const slope = pick(r, [-1, 1, 2] as const);
      pts = Array.from({ length: n }, (_, i) => [i + int(r, 0, 1), slope * i + int(r, -1, 1)] as [number, number]);
      const t = solvePca({ points: pts, standardise: false });
      if (!t.tie && t.lambda2 > 0) break;
    }
    const out = solvePca({ points: pts, standardise: false });
    const askShare = r() < 0.5;
    const value = askShare ? out.explained1 * 100 : out.lambda1;
    return {
      prompt: [`Points: ${pts.map((p) => `(${p[0]}, ${p[1]})`).join(', ')}.`, askShare ? 'Using the sample covariance matrix (divide by n − 1), what percentage of the total variance does the first principal component explain?' : 'Using the sample covariance matrix (divide by n − 1), what is its largest eigenvalue λ1?'],
      ask: askShare ? 'Variance explained by PC1 (%)' : 'λ1',
      kind: 'number',
      value,
      tolerance: Math.abs(value) * 0.004,
      answer: pcaSig(value),
      hint: 'Centre the points, form [[sxx, sxy], [sxy, syy]], then λ = (a + d)/2 ± √(((a − d)/2)² + b²).',
      working: [out.lines[0]!, out.lines[1]!, out.lines[2]!, ...(askShare ? [out.lines[5]!] : [])],
    };
  },
  shaper(r) {
    if (r() < 0.5) {
      const C = pick(r, [0.5, 1, 2, 4, 8] as const);
      const M = pick(r, [10, 20, 25, 50] as const);
      const rho = pick(r, [1, 2, 4, 5] as const);
      const value = tokenBurstLength(C, rho, M) * 1000;
      const shown = String(Number(value.toPrecision(4)));
      return {
        prompt: [`A host is shaped by a token bucket of capacity ${C} MB that fills at ${rho} MB/s. The bucket is full and the link runs at ${M} MB/s.`, 'For how long, in milliseconds, can the host send at the full link speed?'],
        ask: 'Burst length (ms)',
        kind: 'number',
        value,
        tolerance: value * 0.004,
        answer: shown,
        hint: 'During the burst the bucket drains at M − ρ, so S = C / (M − ρ).',
        working: [`S = C / (M − ρ) = ${C} / (${M} − ${rho}) s = ${shown} ms.`],
      };
    }
    const arrivals = Array.from({ length: 6 }, () => (r() < 0.3 ? 0 : int(r, 1, 6)));
    const B = int(r, 3, 6);
    const rate = int(r, 1, 3);
    const out = solveShaper({ mode: 'leaky', arrivals, capacity: B, rate, peak: rate });
    return {
      prompt: [`A leaky bucket holds at most ${B} packets and lets out ${rate} per tick. Packets arriving in ticks 0 to 5: ${arrivals.join(', ')}.`, 'In each tick the arrivals enter if there is room (the rest are dropped), then the bucket leaks. How many packets are dropped in total?'],
      ask: 'Packets dropped',
      kind: 'number',
      value: out.totalDropped,
      tolerance: 0,
      answer: String(out.totalDropped),
      hint: 'Track the bucket level: add the arrivals up to the size, count the overflow, then take away the leak rate.',
      working: out.ticks.map((t) => t.note),
    };
  },
  inertia(r) {
    const bf = pick(r, [80, 100, 120, 150] as const);
    const tf = pick(r, [10, 15, 20] as const);
    const tw = pick(r, [10, 12, 20] as const);
    const hw = pick(r, [60, 80, 100, 120] as const);
    const out = solveInertia({ rects: [{ b: tw, h: hw, x: (bf - tw) / 2, y: 0 }, { b: bf, h: tf, x: 0, y: hw }] });
    const askI = r() < 0.5;
    const value = askI ? out.ixx / 1e6 : out.yBar;
    return {
      prompt: [`A T-section has a flange ${bf} mm × ${tf} mm on top of a web ${tw} mm thick and ${hw} mm deep (the web stands centrally under the flange).`, askI ? 'What is its second moment of area Ixx about the horizontal axis through the centroid, in units of 10⁶ mm⁴?' : 'How far is the centroid above the bottom of the web, in mm?'],
      ask: askI ? 'Ixx (× 10⁶ mm⁴)' : 'ȳ (mm)',
      kind: 'number',
      value,
      tolerance: value * 0.004,
      answer: String(Number(value.toPrecision(4))),
      hint: askI ? 'Find ȳ first, then add b·h³/12 + A·d² for the flange and the web.' : 'ȳ = Σ A·y / Σ A, with each part measured to its own centroid.',
      working: [out.lines[1]!, ...out.rows.map((x) => x.note), ...(askI ? [`Ixx = ${inertiaFmt(out.ixx)} mm⁴.`] : [])],
    };
  },
  twoport(r) {
    const ra = int(r, 1, 9) * 10;
    const rb = int(r, 1, 9) * 10;
    const rc = int(r, 1, 9) * 10;
    const rl = pick(r, [50, 100, 200] as const);
    const out = solveTwoPort({ kind: 'z', p: [ra + rc, rc, rc, rb + rc], rl });
    const t = out.sets.find((x) => x.kind === 'abcd')!.p!;
    const y = out.sets.find((x) => x.kind === 'y')!.p!;
    const which = pick(r, ['A', 'B', 'y11', 'zin'] as const);
    const value = which === 'A' ? t[0] : which === 'B' ? t[1] : which === 'y11' ? y[0] : out.zin!;
    const asks = { A: 'the transmission parameter A (no unit)', B: 'the transmission parameter B, in ohms', y11: 'y11, in siemens', zin: `the input resistance with RL = ${rl} Ω on port 2, in ohms` };
    return {
      prompt: [`A T network has series arms of ${ra} Ω (port 1 side) and ${rb} Ω (port 2 side) and a shunt arm of ${rc} Ω.`, `So z11 = ${ra + rc} Ω, z12 = z21 = ${rc} Ω and z22 = ${rb + rc} Ω. What is ${asks[which]}?`],
      ask: which === 'zin' ? 'Zin (Ω)' : which === 'y11' ? 'y11 (S)' : which,
      kind: 'number',
      value,
      tolerance: Math.abs(value) * 0.005,
      answer: String(Number(value.toPrecision(4))),
      hint: which === 'A' ? 'A = z11 / z21.' : which === 'B' ? 'B = Δz / z21, with Δz = z11·z22 − z12·z21.' : which === 'y11' ? 'y11 = z22 / Δz.' : 'Zin = z11 − z12·z21 / (z22 + RL).',
      working: out.lines,
    };
  },
  clt(r) {
    const pop = pick(r, [
      { text: 'a fair six-sided die (1 to 6)', values: [1, 2, 3, 4, 5, 6], weights: [1, 1, 1, 1, 1, 1] },
      { text: 'a fair coin scored 0 for tails and 1 for heads', values: [0, 1], weights: [1, 1] },
      { text: 'a spinner showing 0, 2 or 4 with chances 0.5, 0.3 and 0.2', values: [0, 2, 4], weights: [5, 3, 2] },
      { text: 'a fair four-sided die (1 to 4)', values: [1, 2, 3, 4], weights: [1, 1, 1, 1] },
    ] as const);
    const n = pick(r, [16, 25, 30] as const);
    const out = solveClt({ values: [...pop.values], weights: [...pop.weights], n, c: 0 });
    const askSe = r() < 0.4;
    const c = Number((out.mu + (pick(r, [-1, 1] as const) * int(r, 3, 12) * out.sigma) / 10 / Math.sqrt(n) * 2).toFixed(2));
    const z = (c - out.mu) / (out.sigma / Math.sqrt(n));
    const value = askSe ? out.sigma / Math.sqrt(n) : phi(z);
    return {
      prompt: [`Samples of n = ${n} are taken from ${pop.text}.`, askSe ? 'What is the standard error of the sample mean, σ/√n?' : `Using the central limit theorem (no continuity correction), what is P(X̄ ≤ ${c})?`],
      ask: askSe ? 'σ/√n' : `P(X̄ ≤ ${c})`,
      kind: 'number',
      value,
      tolerance: askSe ? value * 0.005 : 0.005,
      answer: String(Number(value.toPrecision(4))),
      hint: askSe ? 'Find σ of one draw from Σ (x − μ)²·p, then divide by √n.' : 'z = (c − μ) / (σ/√n), then read Φ(z).',
      working: [out.lines[0]!, `σ/√n = ${Number(out.sigma.toPrecision(4))}/√${n} = ${Number((out.sigma / Math.sqrt(n)).toPrecision(4))}.`, ...(askSe ? [] : [`z = (${c} − ${Number(out.mu.toPrecision(4))}) / ${Number((out.sigma / Math.sqrt(n)).toPrecision(4))} = ${Number(z.toPrecision(4))}; Φ(z) = ${Number(phi(z).toPrecision(4))}.`])],
    };
  },
  psychro(r) {
    const t = int(r, 6, 8) * 5;
    const rh = int(r, 3, 8) * 10;
    const out = solvePsychro({ mode: 'rh', t, second: rh, p: 101.325 });
    const which = pick(r, ['w', 'dew', 'h'] as const);
    const value = which === 'w' ? out.w * 1000 : which === 'dew' ? out.dew! : out.h;
    const asks = { w: 'the humidity ratio ω, in grams of water per kg of dry air', dew: 'the dew point, in °C', h: 'the enthalpy, in kJ per kg of dry air' };
    return {
      prompt: [`Air at ${t} °C dry bulb and ${rh} % relative humidity, at 101.325 kPa. The saturation pressure of water at ${t} °C is ${Number(out.pws.toPrecision(4))} kPa.`, `What is ${asks[which]}?`],
      ask: which === 'w' ? 'ω (g/kg)' : which === 'dew' ? 'Dew point (°C)' : 'h (kJ/kg)',
      kind: 'number',
      value,
      tolerance: which === 'dew' ? 0.5 : value * 0.015,
      answer: String(Number(value.toPrecision(4))),
      hint: which === 'w' ? 'pv = φ·pws, then ω = 0.622·pv / (p − pv).' : which === 'dew' ? 'Find pv = φ·pws, then the temperature whose saturation pressure is pv (steam tables).' : 'h = 1.006·T + ω·(2501 + 1.86·T) with ω in kg/kg.',
      working: out.steps,
    };
  },
  rlocus(r) {
    const a = int(r, 1, 4);
    const b = a + int(r, 1, 5);
    const out = solveRlocus({ poles: [{ re: 0, im: 0 }, { re: -a, im: 0 }, { re: -b, im: 0 }], zeros: [], k: 1 });
    const which = pick(r, ['centroid', 'kmax', 'w', 'break'] as const);
    const value = which === 'centroid' ? out.centroid! : which === 'kmax' ? out.crossings[0]!.k : which === 'w' ? out.crossings[0]!.w : out.breakaway[0]!.s;
    const asks = { centroid: 'Where do the asymptotes meet the real axis (the centroid)?', kmax: 'Up to what gain K is the closed loop stable?', w: 'At what frequency ω (rad/s) does the locus cross the imaginary axis?', break: 'Where is the breakaway point on the real axis?' };
    return {
      prompt: [`Unity feedback with G(s) = K / (s(s + ${a})(s + ${b})).`, asks[which]],
      ask: which === 'centroid' ? 'σ' : which === 'kmax' ? 'K' : which === 'w' ? 'ω (rad/s)' : 's',
      kind: 'number',
      value,
      tolerance: Math.max(Math.abs(value) * 0.005, 0.005),
      answer: String(Number(value.toPrecision(4))),
      hint: which === 'centroid' ? 'σ = (Σ poles − Σ zeros) / (n − m).' : which === 'kmax' || which === 'w' ? `Routh on s³ + ${a + b}s² + ${a * b}s + K: the s¹ row vanishes at the limit, and the s² row gives the auxiliary equation.` : 'Set dK/ds = 0 with K = −s(s + a)(s + b) and keep the root between 0 and the nearer pole.',
      working: out.rules.slice(1, 5),
    };
  },
  bincodes(r) {
    const kind = pick(r, ['gray', 'degray', 'xs3', 'bcdadd'] as const);
    if (kind === 'gray') {
      const n = int(r, 9, 255);
      const out = solveBinCodes({ mode: 'decimal', n });
      return {
        prompt: [`Convert ${n} to binary, then to Gray code.`, `Give the Gray code with the same number of bits as the binary (${out.binary.length}).`],
        ask: 'Gray code',
        kind: 'text',
        answer: out.gray,
        hint: 'Copy the top binary bit, then each Gray bit is the XOR of two neighbouring binary bits.',
        working: [`${n} = ${out.binary} in binary.`, ...out.xorRows.map((x) => x.text + '.')],
      };
    }
    if (kind === 'degray') {
      const n = int(r, 9, 255);
      const g = binaryToGray(n.toString(2));
      const out = solveBinCodes({ mode: 'gray', gray: g });
      return {
        prompt: [`The Gray code ${g} is read from an encoder.`, 'What decimal number does it stand for?'],
        ask: 'Decimal value',
        kind: 'number',
        value: n,
        tolerance: 0,
        answer: String(n),
        hint: 'Copy the top bit; each next binary bit is the binary bit before it XOR the Gray bit in its place.',
        working: [...out.xorRows.map((x) => x.text + '.'), `Binary ${out.binary} = ${n}.`],
      };
    }
    if (kind === 'xs3') {
      const n = int(r, 10, 999);
      const out = solveBinCodes({ mode: 'decimal', n });
      return {
        prompt: [`Write ${n} in excess-3 code.`],
        ask: 'Excess-3 code (4 bits per digit)',
        kind: 'text',
        answer: out.xs3.join(' '),
        hint: 'Add 3 to every decimal digit, then write each result in 4 bits.',
        working: [`Digits ${String(n).split('').join(', ')} + 3 = ${String(n).split('').map((d) => Number(d) + 3).join(', ')}.`, `Excess-3: ${out.xs3.join(' ')}.`],
      };
    }
    const a = int(r, 15, 89);
    const b = int(r, 15, 89);
    const out = solveBinCodes({ mode: 'bcdadd', a, b });
    return {
      prompt: [`Add ${a} and ${b} in BCD.`, 'Give the BCD result, 4 bits per decimal digit.'],
      ask: 'BCD sum',
      kind: 'text',
      answer: out.bcd.join(' '),
      hint: 'Add each 4-bit digit as binary; if a digit sum is above 9 or carries out, add 0110 and carry 1.',
      working: out.columns.map((c) => c.note),
    };
  },
  curvefit(r) {
    const model = pick(r, ['line', 'line', 'exp'] as const);
    const xs = [1, 2, 3, 4, 5];
    const a0 = int(r, 2, 9);
    const b0 = model === 'line' ? int(r, -6, 6) / 2 || 1.5 : int(r, 2, 6) / 10;
    const ys = xs.map((x) => {
      const noise = int(r, -3, 3) / 10;
      return model === 'line' ? Math.round((a0 + b0 * x + noise) * 10) / 10 : Math.round(a0 * Math.exp(b0 * x) * (1 + noise / 10) * 10) / 10;
    });
    const out = solveCurveFit({ model, xs, ys, at: null });
    const which = model === 'exp' ? 'b' : pick(r, ['a', 'b'] as const);
    const value = which === 'a' ? out.a : out.b;
    return {
      prompt: [`Fit ${model === 'line' ? 'a straight line y = a + bx' : 'y = a·e^(bx)'} by least squares to these points:`, `x: ${xs.join(', ')}`, `y: ${ys.map(showFit).join(', ')}`],
      ask: which === 'a' ? 'a (the intercept)' : model === 'line' ? 'b (the slope)' : 'b (the exponent)',
      kind: 'number',
      value,
      tolerance: Math.max(Math.abs(value) * 0.005, 0.005),
      answer: showFit(value).replace('−', '-'),
      hint: model === 'line' ? 'Make the Σx, Σy, Σx², Σxy table, then b = (nΣxy − ΣxΣy) / (nΣx² − (Σx)²) and a = (Σy − bΣx) / n.' : 'Take Y = ln y and fit the line Y = A + bx; then a = e^A.',
      working: [...out.normal, ...out.steps.slice(0, -1)],
    };
  },
  pumping(r) {
    const kind = pick(r, ['count', 'break', 'break'] as const);
    if (kind === 'count') {
      const p = int(r, 2, 8);
      return {
        prompt: [`The pumping lemma for regular languages is used with pumping length p = ${p} on a string w of ${p + int(r, 1, 6)} letters.`, 'The split w = xyz must have |xy| ≤ p and |y| ≥ 1.'],
        ask: 'How many different splits are allowed?',
        kind: 'number',
        value: (p * (p + 1)) / 2,
        tolerance: 0,
        answer: String((p * (p + 1)) / 2),
        hint: 'Only the first p letters matter: choose where y starts and where it ends inside them.',
        working: [`x can have 0 to ${p - 1} letters; for |x| = k, y can have 1 to ${p} − k letters.`, `Total = ${p} + ${p - 1} + … + 1 = ${(p * (p + 1)) / 2}.`],
      };
    }
    const lang = pick(r, ['anbn', 'palin', 'ww', 'prime', 'square'] as const);
    const p = lang === 'square' ? int(r, 2, 4) : int(r, 2, 5);
    const a = 'a'.repeat(p);
    const q = [5, 7, 11, 13].find((x) => x >= p + 2)!;
    const w = lang === 'anbn' ? a + 'b'.repeat(p) : lang === 'palin' ? a + 'b' + a : lang === 'ww' ? a + 'b' + a + 'b' : lang === 'prime' ? 'a'.repeat(q) : 'a'.repeat(p * p);
    const out = solvePumping({ lang, p, w });
    const split = pick(r, out.splits);
    const name = PUMPING_LANGUAGES.find((l) => l.id === lang)!.name;
    return {
      prompt: [`L = ${name}, p = ${p}, w = ${showPumpString(w)}.`, `The opponent splits w as x = ${showPumpString(split.x)}, y = ${showPumpString(split.y)}, z = ${showPumpString(split.z)}.`],
      ask: 'Smallest i (0, 2, 3, …) for which xyⁱz is NOT in L',
      kind: 'number',
      value: split.breakI!,
      tolerance: 0,
      answer: String(split.breakI),
      hint: 'Try i = 0 first (remove y), then i = 2, 3, … until the pumped string leaves the language.',
      working: [split.note],
    };
  },
  fpadd(r) {
    const a = int(r, 3, 200) / pick(r, [1, 2, 4, 8] as const);
    const b = (pick(r, [1, 1, -1] as const) * int(r, 1, 60)) / pick(r, [4, 8, 16, 32] as const);
    const out = solveFpAdd({ a, b });
    const kind = pick(r, ['shift', 'exp', 'value'] as const);
    const prompt = [`Add ${showFloat(a)} and ${showFloat(b)} in IEEE 754 single precision.`, `${showFloat(a)} = ${out.a.bits}`, `${showFloat(b)} = ${out.b.bits}`];
    if (kind === 'shift') {
      return {
        prompt,
        ask: 'How many places is the smaller significand shifted right?',
        kind: 'number',
        value: out.shift,
        tolerance: 0,
        answer: String(out.shift),
        hint: 'Subtract the exponents (or the biased exponent fields): the smaller one is shifted right by the difference.',
        working: [out.steps[0]!],
      };
    }
    if (kind === 'exp') {
      return {
        prompt,
        ask: 'Biased exponent of the result (in decimal)',
        kind: 'number',
        value: out.result.biased,
        tolerance: 0,
        answer: String(out.result.biased),
        hint: 'Start from the larger exponent, then adjust it while normalising (+1 for a carry out, −1 for each left shift); add 127.',
        working: out.steps.slice(1),
      };
    }
    return {
      prompt,
      ask: 'The sum, as a decimal number',
      kind: 'number',
      value: out.result.value,
      tolerance: 0.0001,
      answer: String(out.result.value),
      hint: 'Align, add or subtract the significands, normalise, then read the value back.',
      working: out.steps,
    };
  },
  lossless(r) {
    const attrs = ['A', 'B', 'C', 'D'];
    const fdList: string[] = [];
    while (fdList.length < 3) {
      const lhs = pick(r, ['A', 'B', 'C', 'D', 'AB', 'BC', 'CD', 'AC']);
      const rhs = attrs.filter((a) => !lhs.includes(a));
      const fd = `${lhs} -> ${pick(r, rhs)}`;
      if (!fdList.includes(fd)) fdList.push(fd);
    }
    const rels = pick(r, ['AB; BCD', 'ABC; CD', 'AB; ACD', 'ABD; BC', 'AC; BCD', 'AB; BC; CD', 'ABC; AD', 'AD; BCD']);
    const out = solveLossless(parseLossless(attrs.join(' '), fdList.join('\n'), rels).values!);
    const prompt = [`R(A, B, C, D) with F = { ${fdList.join(', ').replace(/->/g, '→')} } is decomposed into ${rels.split('; ').join(', ')}.`];
    const tableau = [...out.steps.map((s) => s.note), out.lossless ? `Row ${out.fullRow! + 1} is all a.` : 'No more changes and no row is all a.'];
    if (pick(r, [true, false] as const)) {
      return {
        prompt,
        ask: 'Is the decomposition lossless? Answer yes or no',
        kind: 'text',
        answer: out.lossless ? 'yes' : 'no',
        hint: out.binary ? 'For two relations: the join is lossless when (R1 ∩ R2)⁺ contains R1 or R2.' : 'Build the tableau (a where the relation has the attribute) and apply each dependency until a row is all a or nothing changes.',
        working: out.binary ? [out.binary, ...tableau] : tableau,
      };
    }
    return {
      prompt,
      ask: 'How many dependencies of F are lost (not preserved)?',
      kind: 'number',
      value: out.lost.length,
      tolerance: 0,
      answer: String(out.lost.length),
      hint: 'A dependency inside one relation is kept. Otherwise grow X with (X ∩ Rᵢ)⁺ ∩ Rᵢ over every relation and see if the right side is reached.',
      working: out.checks.map((c) => c.note),
    };
  },
  putnam(r) {
    const size = pick(r, [20000, 40000, 50000, 60000, 80000, 100000, 120000, 150000] as const);
    const c = pick(r, [2000, 4000, 5000, 8000, 10000, 12000] as const);
    const td = pick(r, [1, 1.5, 2, 2.5, 3] as const);
    const td2 = Math.round(td * pick(r, [0.8, 0.9, 1.2, 1.25] as const) * 100) / 100;
    const out = solvePutnam(parsePutnam(String(size), String(c), String(td), String(td2)).values!);
    const ask = pick(r, ['effort', 'peak', 'dev', 'other'] as const);
    const value = ask === 'effort' ? out.plan.effort : ask === 'peak' ? out.plan.peak : ask === 'dev' ? out.plan.devEffort : out.other.effort;
    const asks = {
      effort: 'Total life-cycle effort K (person-years)',
      peak: 'Peak staff (people)',
      dev: 'Effort used up to delivery (person-years)',
      other: `Total effort K if delivered in ${td2} years instead (person-years)`,
    } as const;
    return {
      prompt: [
        `Putnam's model: a product of ${size} lines of code, productivity parameter C = ${c}, planned delivery time td = ${td} years.`,
        'Use L = C · K^(1/3) · td^(4/3) and the Rayleigh staffing curve.',
      ],
      ask: asks[ask],
      kind: 'number',
      value,
      tolerance: Math.max(0.051, Math.abs(value) * 0.005),
      answer: String(Math.round(value * 100) / 100),
      hint: 'K = (L/C)³ / td⁴. Effort to delivery = 0.3935 K. Peak staff = K/(td√e). Another schedule: K2 = K (td/td2)⁴.',
      working: out.steps,
    };
  },
  funcmap(r) {
    const m = int(r, 3, 4);
    const n = int(r, 3, 4);
    const A = Array.from({ length: m }, (_, i) => String(i + 1));
    const B = ['a', 'b', 'c', 'd'].slice(0, n);
    const arrows = A.map((x) => `${x}→${pick(r, B)}`);
    const out = solveFuncMap(parseFuncMap(A.join(' '), B.join(' '), arrows.join(', ')).values!);
    const prompt = [`A = {${A.join(', ')}}, B = {${B.join(', ')}} and f: A → B is ${arrows.join(', ')}.`];
    const ask = pick(r, ['oneone', 'onto', 'missed', 'countOnto', 'countOneOne'] as const);
    if (ask === 'oneone' || ask === 'onto') {
      const yes = ask === 'oneone' ? out.oneOne : out.onto;
      return {
        prompt,
        ask: ask === 'oneone' ? 'Is f one-one (injective)? Answer yes or no' : 'Is f onto (surjective)? Answer yes or no',
        kind: 'text',
        answer: yes ? 'yes' : 'no',
        hint: ask === 'oneone' ? 'One-one: no two elements of A share an image.' : 'Onto: every element of B is the image of something in A.',
        working: out.steps.slice(0, 3),
      };
    }
    const counts = funcMapCounts(m, n);
    const value = ask === 'missed' ? out.missed.length : ask === 'countOnto' ? counts.onto : counts.oneOne;
    return {
      prompt: ask === 'missed' ? prompt : [`A has ${m} elements and B has ${n} elements.`],
      ask: ask === 'missed' ? 'How many elements of B have no preimage?' : ask === 'countOnto' ? 'How many onto functions are there from A to B?' : 'How many one-one functions are there from A to B?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        ask === 'missed'
          ? 'List the range f(A); count the elements of B that are not in it.'
          : ask === 'countOnto'
            ? 'Onto: Σ (−1)^k C(n, k) (n − k)^m for k = 0 … n.'
            : 'One-one: n!/(n − m)! when m ≤ n, otherwise 0.',
      working: ask === 'missed' ? out.steps.slice(0, 3) : [out.steps[out.steps.length - 1]!],
    };
  },
  complexnum(r) {
    const [re, im] = pick(r, [[3, 4], [1, 1], [1, -1], [-1, 1], [-2, 2], [0, 2], [-8, 0], [5, 12], [-3, 4], [6, -8], [1, 2], [-2, -1]] as const);
    const n = int(r, 2, 6);
    const out = solveComplexNum(parseComplexNum(complexNumText(re, im), String(n)).values!);
    const ask = pick(r, ['mod', 'arg', 'powRe', 'powIm', 'rootRe'] as const);
    const value = ask === 'mod' ? out.modulus : ask === 'arg' ? out.argDeg : ask === 'powRe' ? out.power.re : ask === 'powIm' ? out.power.im : out.roots[0]!.re;
    const asks = {
      mod: 'Modulus |z|',
      arg: 'Principal argument of z in degrees (−180 to 180)',
      powRe: `Real part of z^${n}`,
      powIm: `Imaginary part of z^${n}`,
      rootRe: `Real part of the principal (k = 0) ${complexRootName(n).replace(/s$/, '')} of z`,
    } as const;
    return {
      prompt: [`z = ${complexNumText(re, im)}.`],
      ask: asks[ask],
      kind: 'number',
      value,
      tolerance: Math.max(0.011, Math.abs(value) * 0.002),
      answer: String(Math.round(value * 1000) / 1000),
      hint: 'r = √(a² + b²), θ = atan2(b, a). De Moivre: zⁿ = rⁿ(cos nθ + i sin nθ). Roots: r^(1/n) at angles (θ + 360°k)/n.',
      working: out.steps,
    };
  },
  backprop(r) {
    const wt = () => pick(r, [-0.5, -0.4, -0.3, -0.2, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8] as const);
    const x = [pick(r, [0, 0.5, 1] as const), pick(r, [0.5, 1] as const)] as const;
    const target = pick(r, [0, 1, 0.5] as const);
    const rate = pick(r, [0.5, 1] as const);
    const units = [`${wt()} ${wt()} 0`, `${wt()} ${wt()} 0`, `${wt()} ${wt()} 0`];
    const out = solveBackprop(parseBackprop(`${x[0]} ${x[1]}`, String(target), units[0]!, units[1]!, units[2]!, String(rate)).values!);
    const ask = pick(r, ['o', 'error', 'deltaO', 'v1', 'w11'] as const);
    const value = ask === 'o' ? out.before.o : ask === 'error' ? out.before.error : ask === 'deltaO' ? out.deltaO : ask === 'v1' ? out.newOut[0] : out.newH1[0];
    const [a, b] = [units[0]!.split(' '), units[1]!.split(' ')];
    const v = units[2]!.split(' ');
    const asks = {
      o: 'Output o (4 decimal places)',
      error: 'Error E = ½(t − o)² before the update (4 decimal places)',
      deltaO: 'Output delta δo = (t − o)·o(1 − o) (4 decimal places)',
      v1: 'New weight v1 from h1 to the output (4 decimal places)',
      w11: 'New weight from x1 to h1 (4 decimal places)',
    } as const;
    return {
      prompt: [
        `A 2-2-1 network with sigmoid units and no biases gets x1 = ${x[0]}, x2 = ${x[1]} with target t = ${target} and learning rate η = ${rate}.`,
        `Weights: x1→h1 = ${a[0]}, x2→h1 = ${a[1]}, x1→h2 = ${b[0]}, x2→h2 = ${b[1]}, h1→o = ${v[0]}, h2→o = ${v[1]}.`,
      ],
      ask: asks[ask],
      kind: 'number',
      value,
      tolerance: Math.max(0.0006, Math.abs(value) * 0.003),
      answer: String(Math.round(value * 10000) / 10000),
      hint: 'h = σ(Σwx), o = σ(Σvh). δo = (t − o)o(1 − o); v ← v + η δo h. δh = h(1 − h)·v·δo with the old v; w ← w + η δh x.',
      working: out.steps,
    };
  },
  waitfor(r) {
    const n = int(r, 3, 5);
    const procs = Array.from({ length: n }, (_, i) => `P${i + 1}`);
    const holds = procs.map((p, i) => `${p}: R${i + 1}`);
    // Half the time plant a cycle P1 → P2 → … → Pk → P1; the rest wait at random.
    const k = r() < 0.5 ? int(r, 2, n) : 0;
    const reqs: string[] = [];
    for (let i = 1; i <= n; i++) {
      const j = i <= k ? (i % k) + 1 : int(r, 1, n);
      if (j !== i && (i <= k || r() < 0.7)) reqs.push(`P${i}: R${j}`);
    }
    const out = solveWaitFor(parseWaitFor(holds.join(', '), reqs.join(', ')).values!);
    const prompt = [`Each resource has one instance. Holds: ${holds.join(', ')}.`, `Waits for: ${reqs.length ? reqs.join(', ') : 'nothing'}.`];
    const ask = pick(r, ['any', 'count', 'first'] as const);
    if (ask === 'any' || (ask === 'first' && !out.order.length)) {
      return {
        prompt,
        ask: 'Is there a deadlock? Answer yes or no',
        kind: 'text',
        answer: out.deadlocked.length ? 'yes' : 'no',
        hint: 'Draw an edge Pi → Pj when Pi waits for a resource Pj holds. With one instance per resource, a cycle means deadlock.',
        working: [...out.edges.map((e) => `${e.from} → ${e.to} (${e.resource})`), out.answer],
      };
    }
    if (ask === 'first') {
      return {
        prompt,
        ask: 'Which process can finish first? (If several can, give the lowest-numbered one, such as P2)',
        kind: 'text',
        answer: out.order[0]!,
        hint: 'A process that waits for nothing can finish now and release what it holds.',
        working: out.steps.map((s) => s.note),
      };
    }
    return {
      prompt,
      ask: 'How many processes are deadlocked (on a cycle or stuck waiting behind one)?',
      kind: 'number',
      value: out.deadlocked.length,
      tolerance: 0,
      answer: String(out.deadlocked.length),
      hint: 'Reduce the wait-for graph: remove any process that waits on no remaining process, again and again. Whoever is left is deadlocked.',
      working: [...out.steps.map((s) => s.note), out.answer],
    };
  },
  vibration(r) {
    const m = pick(r, [2, 4, 5, 8, 10, 20] as const);
    const k = pick(r, [800, 1000, 2000, 5000, 8000, 20000] as const);
    const c = pick(r, [10, 20, 40, 60, 100, 150] as const);
    const out = solveVibration(parseVibration(String(m), String(k), String(c), '10', '0').values!);
    const ask = out.kind === 'underdamped' ? pick(r, ['wn', 'fn', 'cc', 'zeta', 'wd', 'delta'] as const) : pick(r, ['wn', 'fn', 'cc', 'zeta'] as const);
    const value = { wn: out.wn, fn: out.fn, cc: out.cc, zeta: out.zeta, wd: out.wd ?? 0, delta: out.delta ?? 0 }[ask];
    const asks = {
      wn: 'Undamped natural frequency ωn in rad/s',
      fn: 'Natural frequency fn in Hz',
      cc: 'Critical damping coefficient cc in N·s/m',
      zeta: 'Damping ratio ζ',
      wd: 'Damped natural frequency ωd in rad/s',
      delta: 'Logarithmic decrement δ',
    } as const;
    return {
      prompt: [`A mass of ${m} kg hangs on a spring of stiffness ${k} N/m with a viscous damper of ${c} N·s/m. It is pulled down 10 mm and released.`],
      ask: asks[ask],
      kind: 'number',
      value,
      tolerance: Math.max(0.0006, Math.abs(value) * 0.003),
      answer: String(Number(value.toPrecision(4))),
      hint: 'ωn = √(k/m), fn = ωn/2π, cc = 2√(km), ζ = c/cc, ωd = ωn√(1 − ζ²), δ = 2πζ/√(1 − ζ²).',
      working: out.steps,
    };
  },
  statespace(r) {
    const e = () => int(r, -3, 3);
    const A = [
      [e(), e()],
      [e(), e()],
    ];
    const B = [pick(r, [0, 1, 1, 2] as const), pick(r, [0, 1, 1, -1] as const)];
    const C = [pick(r, [1, 1, 0, 2] as const), pick(r, [0, 1, 1, -1] as const)];
    if (B[0] === 0 && B[1] === 0) B[1] = 1;
    if (C[0] === 0 && C[1] === 0) C[0] = 1;
    const out = solveStateSpace(parseStateSpace(A.map((row) => row.join(' ')).join('; '), B.join('; '), C.join(' ')).values!);
    const prompt = [`ẋ = Ax + Bu, y = Cx with A = [${A.map((row) => row.join(' ')).join('; ')}], B = [${B.join('; ')}] and C = [${C.join(' ')}].`.replace(/-/g, '−')];
    const ask = pick(r, ['ctrl', 'obs', 'a1', 'a0'] as const);
    if (ask === 'ctrl' || ask === 'obs') {
      return {
        prompt,
        ask: ask === 'ctrl' ? 'Is the system controllable? Answer yes or no' : 'Is the system observable? Answer yes or no',
        kind: 'text',
        answer: (ask === 'ctrl' ? out.controllable : out.observable) ? 'yes' : 'no',
        hint: ask === 'ctrl' ? 'Form Qc = [B AB]. Controllable when det Qc ≠ 0 (rank 2).' : 'Form Qo = [C; CA]. Observable when det Qo ≠ 0 (rank 2).',
        working: out.steps.slice(0, 2),
      };
    }
    const value = out.charPoly[ask === 'a1' ? 1 : 2]!;
    return {
      prompt,
      ask: ask === 'a1' ? 'Coefficient a₁ in det(sI − A) = s² + a₁s + a₀' : 'Constant term a₀ in det(sI − A) = s² + a₁s + a₀',
      kind: 'number',
      value,
      tolerance: 0.001,
      answer: String(Math.round(value * 1000) / 1000),
      hint: 'For a 2 × 2 matrix, det(sI − A) = s² − (trace A)s + det A.',
      working: [out.steps[2]!],
    };
  },
  adc(r) {
    const bits = pick(r, [4, 6, 8, 8, 10, 12] as const);
    const vref = pick(r, [2.5, 5, 5, 10] as const);
    const vin = Math.round(int(r, 3, 97) * vref) / 100;
    const clock = pick(r, [100, 200, 500, 1000, 2000] as const);
    const out = solveAdc(parseAdc(String(bits), String(vref), String(vin), String(clock)).values!);
    const prompt = [`${bits === 8 ? 'An' : 'A'} ${bits}-bit successive-approximation ADC has Vref = ${vref} V and a ${clock} kHz clock (one bit per clock). The input is Vin = ${vin} V.`];
    const ask = pick(r, ['lsb', 'code', 'code', 'vout', 'flash', 'time'] as const);
    const working = [...out.steps.map((s) => s.note), out.answer];
    if (ask === 'code' || ask === 'flash') {
      const value = ask === 'code' ? out.code : out.flashComparators;
      return {
        prompt,
        ask: ask === 'code' ? 'Output code in decimal' : `How many comparators would ${bits === 8 ? 'an' : 'a'} ${bits}-bit flash ADC need?`,
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: ask === 'code' ? 'Try each bit from the top: keep it when Vin ≥ the DAC voltage of the trial code. The result is ⌊Vin / LSB⌋ with LSB = Vref / 2ⁿ.' : 'A flash ADC compares Vin with every threshold at once: 2ⁿ − 1 comparators.',
        working,
      };
    }
    const value = ask === 'lsb' ? out.lsb * 1000 : ask === 'vout' ? out.vout : out.sarTime * 1e6;
    const asks = { lsb: 'One LSB (step size) in mV', vout: 'Voltage the output code stands for, in V', time: 'Conversion time in µs' } as const;
    return {
      prompt,
      ask: asks[ask],
      kind: 'number',
      value,
      tolerance: Math.max(0.0006, Math.abs(value) * 0.003),
      answer: String(Number(value.toPrecision(4))),
      hint: ask === 'time' ? 'A SAR ADC decides one bit per clock: time = n / f.' : 'LSB = Vref / 2ⁿ; the output code is ⌊Vin / LSB⌋ and it stands for code × LSB.',
      working,
    };
  },
  pfc(r) {
    const phases = pick(r, [1, 1, 3] as const);
    const p = phases === 1 ? pick(r, [2, 3, 5, 8, 10, 15] as const) : pick(r, [20, 50, 75, 100, 150, 200] as const);
    const pf1 = pick(r, [0.6, 0.65, 0.7, 0.75, 0.8] as const);
    const pf2 = pick(r, [0.9, 0.92, 0.95, 0.98, 1] as const);
    const v = phases === 1 ? 230 : pick(r, [400, 415, 440] as const);
    const out = solvePfc(parsePfc(String(phases), String(p), String(pf1), String(pf2), String(v), '50').values!);
    const prompt = [
      phases === 1
        ? `A single-phase load takes ${p} kW at ${pf1} power factor lagging from a ${v} V, 50 Hz supply. A capacitor across it raises the power factor to ${pf2}.`
        : `A balanced three-phase load takes ${p} kW at ${pf1} power factor lagging from a ${v} V (line), 50 Hz supply. A delta-connected capacitor bank raises the power factor to ${pf2}.`,
    ];
    const ask = pick(r, ['qc', 'qc', 'c', 'i2', 's2'] as const);
    const value = { qc: out.qc, c: out.c * 1e6, i2: out.i2, s2: out.s2 }[ask];
    const asks = {
      qc: 'Reactive power the capacitors must supply, in kVAR',
      c: phases === 1 ? 'Capacitance needed, in µF' : 'Capacitance per phase of the delta bank, in µF',
      i2: 'Line current after correction, in A',
      s2: 'Apparent power after correction, in kVA',
    } as const;
    return {
      prompt,
      ask: asks[ask],
      kind: 'number',
      value,
      tolerance: Math.max(0.0006, Math.abs(value) * 0.004),
      answer: String(Number(value.toPrecision(4))),
      hint: 'Qc = P(tan φ1 − tan φ2) with φ = cos⁻¹ pf. Single-phase C = Qc/(2πfV²); a delta bank needs Qc/(3 × 2πfV²) per phase. I = S/V or S/(√3 V), with S = P/pf.',
      working: [...out.steps, out.answer],
    };
  },
  notch(r) {
    const kind = pick<NotchKind>(r, ['rectangular', 'triangular', 'trapezoidal']);
    const b = kind === 'triangular' ? 0 : pick(r, [0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.5, 2] as const);
    const theta = kind === 'rectangular' ? 0 : pick(r, [60, 90, 90, 120] as const);
    const cd = pick(r, [0.6, 0.61, 0.62, 0.64] as const);
    const h = pick(r, [10, 12, 15, 18, 20, 25, 30] as const);
    const out = solveNotch({ kind, b, theta, cd, h, n: 0 });
    const value = Number((out.q * 1000).toPrecision(4));
    const shape = kind === 'rectangular' ? `a rectangular notch ${b} m wide` : kind === 'triangular' ? `a V-notch with an included angle of ${theta}°` : `a trapezoidal notch with a ${b} m crest and sides making an included angle of ${theta}°`;
    return {
      prompt: [`Water flows over ${shape} (C_d = ${cd}).`, `The head over the crest is ${h} cm. Ignore the velocity of approach and take g = 9.81 m/s².`],
      ask: 'Discharge in litres per second',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.004),
      answer: String(value),
      hint: kind === 'rectangular' ? 'Q = (2/3) C_d b √(2g) H^1.5 with H in metres; multiply m³/s by 1000.' : kind === 'triangular' ? 'Q = (8/15) C_d tan(θ/2) √(2g) H^2.5 with H in metres; multiply m³/s by 1000.' : 'Add the rectangular middle (2/3) C_d b √(2g) H^1.5 and the two side triangles (8/15) C_d tan(θ/2) √(2g) H^2.5.',
      working: out.lines.slice(0, -1),
    };
  },
  infoflow(r) {
    const names = ['main', 'input', 'process', 'report', 'check', 'compute', 'format', 'log'].slice(0, int(r, 6, 8));
    const calls: [string, string][] = [];
    for (let j = 1; j < names.length; j++) {
      calls.push([names[int(r, 0, j - 1)]!, names[j]!]);
      for (let i = 0; i < j; i++) if (r() < 0.2 && !calls.some(([a, b]) => a === names[i] && b === names[j])) calls.push([names[i]!, names[j]!]);
    }
    calls.sort((x, y) => names.indexOf(x[0]) - names.indexOf(y[0]) || names.indexOf(x[1]) - names.indexOf(y[1]));
    const loc: Record<string, number> = {};
    for (const m of names) loc[m] = 5 * int(r, 2, 20);
    const out = solveInfoFlow({ calls, loc });
    const middle = out.rows.filter((x) => x.fanIn > 0 && x.fanOut > 0);
    const row = middle.length ? pick(r, middle) : pick(r, out.rows.filter((x) => x.fanIn > 0));
    const text = names.filter((m) => calls.some(([a]) => a === m)).map((m) => `${m} → ${calls.filter(([a]) => a === m).map(([, b]) => b).join(', ')}`);
    return {
      prompt: ['A program’s modules call each other like this (calls only, no recursion):', ...text, `Lines of code: ${names.map((m) => `${m} ${loc[m]}`).join(', ')}.`],
      ask: `Henry–Kafura complexity of ${row.module}, length × (fan-in × fan-out)²`,
      kind: 'number',
      value: row.hk!,
      tolerance: 0,
      answer: String(row.hk),
      hint: 'Fan-in counts the distinct modules that call it; fan-out counts the distinct modules it calls.',
      working: [`${row.module} is called by ${row.callers.join(', ')} (fan-in ${row.fanIn}) and calls ${row.callees.length ? row.callees.join(', ') : 'nothing'} (fan-out ${row.fanOut}).`, `HK = ${row.loc} × (${row.fanIn} × ${row.fanOut})² = ${row.hk}.`],
    };
  },
  lpm(r) {
    // A /16 block with a /20 inside it, a /23 inside that, and a /24 elsewhere in the /16.
    const a = int(r, 11, 223);
    const b = int(r, 0, 255);
    const c20 = 16 * int(r, 0, 14);
    const c23 = c20 + 2 * int(r, 0, 7);
    const c24 = c20 + 16;
    const route = (c: number, len: number) => ({ net: ((a << 24) >>> 0) + (b << 16) + (c << 8), len });
    const hops = ['R1', 'R2', 'R3', 'R4', 'ISP'];
    const routes = [route(0, 16), route(c20, 20), route(c23, 23), route(c24, 24), { net: 0, len: 0 }].map((x, i) => ({ ...x, hop: hops[i]!, text: `${ipText(x.net)}/${x.len}` }));
    const third = pick(r, [c23 + int(r, 0, 1), c20 + int(r, 0, 15), c24, (c20 + 32 + int(r, 0, 200)) % 256] as const);
    const address = ((a << 24) >>> 0) + (b << 16) + (third << 8) + int(r, 1, 254);
    const out = solveLpm({ routes, addresses: [address] });
    const res = out.results[0]!;
    const hop = res.chosen === -1 ? 'dropped' : routes[res.chosen]!.hop;
    const askLen = pick(r, [false, true] as const);
    return {
      prompt: ['A router’s forwarding table:', ...routes.map((x) => `${x.text} → ${x.hop}`), `A packet arrives for ${res.addressText}.`],
      ask: askLen ? 'Prefix length of the route used' : 'Next hop it is sent to',
      kind: askLen ? 'number' : 'text',
      value: askLen ? routes[res.chosen]!.len : undefined,
      tolerance: askLen ? 0 : undefined,
      answer: askLen ? String(routes[res.chosen]!.len) : hop,
      hint: 'Keep every route whose first /n bits equal the address’s first n bits; the longest such prefix wins. 0.0.0.0/0 matches everything.',
      working: [res.note],
    };
  },
  deadprev(r) {
    const scheme = pick<DeadPrevScheme>(r, ['wait-die', 'wound-wait']);
    const items = ['A', 'B'];
    const steps: string[] = [];
    // Each of three transactions locks two things in turn, so their requests cross.
    for (let k = 0; k < 6; k++) steps.push(`${pick(r, ['S', 'X', 'X'] as const)}${(k % 3) + 1}(${items[((k % 3) + (k < 3 ? 0 : 1)) % 2]})`);
    for (let k = 1; k <= 3; k++) steps.push(`C${k}`);
    const order = pick(r, [['T1', 'T2', 'T3'], ['T2', 'T1', 'T3'], ['T3', 'T2', 'T1'], ['T1', 'T3', 'T2']] as const);
    const out = solveDeadPrev(parseDeadPrev(scheme, order.join(' '), steps.join(' ')).values!);
    return {
      prompt: [`Timestamps make ${order[0]} the oldest, then ${order[1]}, then ${order[2]}.`, `Under ${scheme}, the transactions ask for locks in this order (S shared, X exclusive, C commit):`, steps.join('  ')],
      ask: 'How many transactions are rolled back?',
      kind: 'number',
      value: out.aborted.length,
      tolerance: 0,
      answer: String(out.aborted.length),
      hint: scheme === 'wait-die' ? 'On a conflict, an older requester waits and a younger one dies. A rolled-back transaction’s later steps are skipped.' : 'On a conflict, an older requester wounds (rolls back) the younger holder; a younger requester waits.',
      working: out.rows.map((x) => `${x.text}: ${x.note}`),
    };
  },
  distfit(r) {
    const model = pick(r, ['binomial', 'poisson'] as const);
    const k = model === 'binomial' ? pick(r, [4, 5, 6] as const) : 5;
    const freq = Array.from({ length: k }, (_, x) => (model === 'binomial' ? int(r, 3, 30) + (x > 0 && x < k - 1 ? 20 : 0) : int(r, 4, 12) * (k - x) * (k - x)));
    const out = solveDistFit({ freq, model, alpha: 0.05 });
    const x = int(r, 0, k - 2);
    const expected = out.classes[x]!.expected;
    const value = Number(expected.toPrecision(4));
    const table = `x: ${freq.map((_, i) => i).join(', ')}; f: ${freq.join(', ')}`;
    const lead = model === 'binomial' ? `A binomial distribution (n = ${k - 1}) is fitted to this frequency table:` : 'A Poisson distribution is fitted to this frequency table:';
    return {
      prompt: [lead, table, `What is the expected frequency of x = ${x}?`],
      ask: `Expected frequency of x = ${x}`,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, value * 0.002),
      answer: showDistFit(expected),
      hint: model === 'binomial' ? 'Find the mean x̄ = Σfx / N, then p = x̄ / n. The expected frequency is N · C(n, x) pˣ qⁿ⁻ˣ.' : 'Find the mean x̄ = Σfx / N, which is λ. The expected frequency is N · e^(−λ) λˣ / x!.',
      working: [out.lines[0]!, out.lines[1]!, `Expected frequency of x = ${x}: ${out.total} × ${showDistFit(out.classes[x]!.prob)} = ${showDistFit(expected)}.`],
    };
  },
  hazards(r) {
    const forwarding = r() < 0.5;
    const first = pick(r, ['LW R1, 0(R2)', 'ADD R1, R2, R3', 'LW R1, 8(R5)', 'SUB R1, R4, R2'] as const);
    const middle = pick(r, [[], ['ADD R6, R7, R8'], ['OR R6, R1, R7']] as const);
    const use = pick(r, ['ADD R3, R1, R4', 'SUB R3, R4, R1', 'AND R3, R1, R1'] as const);
    const last = pick(r, ['SW R3, 4(R2)', 'ADDI R5, R3, 1', 'OR R5, R6, R7'] as const);
    const lines = [first, ...middle, use, last];
    const out = solveHazards(parseHazards(lines.join('\n'), forwarding).values!);
    const mode = forwarding ? 'with full forwarding' : 'without forwarding (the register file is written in the first half of a cycle and read in the second)';
    return {
      prompt: [`These instructions run on the classic five-stage pipeline (IF ID EX MEM WB) ${mode}:`, ...lines, 'How many clock cycles does it take until the last instruction finishes WB?'],
      ask: 'Total clock cycles',
      kind: 'number',
      value: out.run.cycles,
      tolerance: 0,
      answer: String(out.run.cycles),
      hint: forwarding ? 'With forwarding only a load followed at once by an instruction that uses the loaded value stalls, for one cycle. Total = instructions + 4 + stalls.' : 'Without forwarding a dependent instruction may read the register in the producer’s WB cycle at the earliest. Total = instructions + 4 + stalls.',
      working: [...out.run.rows.map((x, i) => `${i + 1}. ${x.text}: IF ${x.at[0]}, ID ${x.at[1]}, EX ${x.at[2]}, MEM ${x.at[3]}, WB ${x.at[4]}${x.stalls ? ` (${x.stalls} stall${x.stalls === 1 ? '' : 's'})` : ''}.`), `${lines.length} + 4 + ${out.run.stalls} stalls = ${out.run.cycles} cycles.`],
    };
  },
  lexer(r) {
    const v = () => pick(r, ['a', 'b', 'i', 'n', 'sum', 'count', 'x', 'y'] as const);
    const k = () => String(int(r, 0, 99));
    const stmts = [
      () => `int ${v()} = ${v()} + ${k()};`,
      () => `printf("${pick(r, ['%d', 'x = %d', 'sum = %d, i = %d', 'done'] as const)}", ${v()});`,
      () => `for (${v()} = 0; ${v()} < ${v()}; ${v()}++)`,
      () => `${v()} = ${v()}+++${v()};`,
      () => `if (${v()} >= ${k()}) ${v()} -= ${k()};`,
      () => `while (${v()} != 0) { ${v()} = ${v()} / 10; }`,
      () => `${v()} += ${v()} * ${k()}; /* update */`,
      () => `return ${v()} % ${k()}; // result`,
      () => `float ${v()} = ${pick(r, ['2.5', '0.75', '1e3'] as const)} * ${v()};`,
      () => `scanf("%d", &${v()});`,
    ];
    const n = int(r, 1, 2);
    const code = Array.from({ length: n }, () => pick(r, stmts)()).join('\n');
    const out = solveLexer(parseLexer(code).values!);
    const what = pick(r, ['tokens', 'tokens', 'tokens', 'identifier', 'operator'] as const);
    const value = what === 'tokens' ? out.tokens.length : out.counts[what];
    return {
      prompt: ['The lexical analyser of a C compiler reads:', ...code.split('\n')],
      ask: what === 'tokens' ? 'How many tokens are there?' : `How many ${what} tokens are there (count every occurrence)?`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Scan left to right taking the longest lexeme that forms a token; whitespace and comments are not tokens, and a whole string literal is one token.',
      working: [out.tokens.map((t) => t.text).join('  ·  '), out.answer],
    };
  },
  quant(r) {
    const domains = ['1 2 3 4', '0 1 2 3', '1 2 3 6', '−2 −1 0 1 2', '1 2 4 8', '2 3 4 5'];
    const d = pick(r, domains);
    const p = pick(r, Object.keys(QUANT_PREDICATES) as QuantPredicate[]);
    const o = pick(r, Object.keys(QUANT_ORDERS) as QuantOrder[]);
    const out = solveQuantifier(parseQuantifier(d, p, o).values!);
    const answer = out.value ? 'true' : 'false';
    return {
      prompt: [`The domain of x and y is {${d.split(' ').join(', ')}}.`, `Is ${out.formula} true or false?`],
      ask: 'Answer true or false',
      kind: 'text',
      answer,
      hint: 'Work from the outside in: for each value of the outer variable, check the inner quantifier over the whole domain. ∀ needs every case, ∃ needs one witness.',
      working: [...out.rows.map((x) => x.note), out.answer, `Its negation: ${out.negation}.`],
    };
  },
  truss(r) {
    const w = int(r, 2, 4);
    const h = int(r, 2, 4);
    const P = pick(r, [6, 8, 10, 12, 20] as const);
    const four = r() < 0.5;
    const joints = four ? `A 0 0, B ${w} 0, C ${2 * w} 0, D ${w} ${h}` : `A 0 0, B ${2 * w} 0, C ${w} ${h}`;
    const members = four ? 'AB BC CD DA BD' : 'AB BC CA';
    const supports = four ? 'A pin, C roller' : 'A pin, B roller';
    const at = four ? pick(r, ['B', 'D'] as const) : 'C';
    const out = solveTruss(parseTruss(joints, members, supports, `${at} 0 -${P}`).values!);
    const m = pick(r, out.members);
    return {
      prompt: [
        `A plane truss has joints ${joints} (metres) and members ${members}.`,
        `${supports.replace(', ', ' and ').replace('pin', 'is pinned').replace('roller', 'is on a roller')}. A load of ${P} kN acts downwards at ${at}.`,
      ],
      ask: `Force in member ${m.name} (kN, tension positive, compression negative)`,
      kind: 'number',
      value: m.force,
      tolerance: Math.max(0.011, Math.abs(m.force) * 0.002),
      answer: trussNum(m.force),
      hint: 'Find the reactions from the whole truss first, then start at a joint with at most two unknown members and use ΣFx = 0 and ΣFy = 0.',
      working: [`Reactions: ${out.reactions.map((x) => `${x.name} (${trussNum(x.rx)}, ${trussNum(x.ry)}) kN`).join(', ')}.`, ...out.members.map((x) => `${x.name}: ${trussNum(x.force)} kN (${x.state})`)],
    };
  },
  hydro(r) {
    const shape = pick<HydroShape>(r, ['rect', 'rect', 'tridown', 'triup', 'circle']);
    const b = pick(r, [1, 1.5, 2, 3, 4] as const);
    const d = pick(r, [1, 1.5, 2, 3, 4] as const);
    const top = pick(r, [0, 0.5, 1, 1.5, 2, 3] as const);
    const theta = pick(r, [90, 90, 60, 45, 30] as const);
    const s = pick(r, [1, 1, 0.9, 0.8] as const);
    const out = solveHydrostatic({ shape, b: shape === 'circle' ? d : b, d, top, theta, s });
    const askDepth = r() < 0.5;
    const value = Number((askDepth ? out.hcp : out.force).toPrecision(4));
    const what = shape === 'circle' ? `circular plate ${d} m in diameter` : shape === 'rect' ? `rectangular plate ${b} m wide and ${d} m long` : `triangular plate with a ${b} m base and ${d} m height, ${shape === 'tridown' ? 'base' : 'apex'} uppermost,`;
    return {
      prompt: [
        `A ${what} is immersed in a liquid of specific gravity ${s}, ${theta === 90 ? 'vertically' : `at ${theta}° to the free surface`}.`,
        `Its top edge is ${top} m below the free surface. Take g = 9.81 m/s².`,
      ],
      ask: askDepth ? 'Depth of the centre of pressure below the free surface (m)' : 'Total pressure force on one face (kN)',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.004),
      answer: showHydro(value),
      hint: askDepth ? 'h̄ = h_top + (centroid distance) sin θ, then h_cp = h̄ + I_G sin²θ ÷ (A h̄).' : 'F = ρ g A h̄, with h̄ the depth of the centroid.',
      working: askDepth ? [out.lines[0]!, out.lines[1]!, out.lines[3]!] : [out.lines[0]!, out.lines[1]!, out.lines[2]!],
    };
  },
  buddy(r) {
    const total = pick(r, [512, 1024] as const);
    const min = pick(r, [16, 32] as const);
    const names = ['A', 'B', 'C', 'D', 'E', 'F'];
    const ops: string[] = [];
    const held: string[] = [];
    let n = 0;
    while (ops.length < 5) {
      if (held.length >= 2 && r() < 0.3) ops.push(`free ${held.splice(int(r, 0, held.length - 1), 1)[0]}`);
      else {
        const name = names[n++]!;
        held.push(name);
        ops.push(`${name} ${int(r, 5, Math.floor(total / 4))}`);
      }
    }
    const out = solveBuddy(parseBuddy(String(total), String(min), ops.join(', ')).values!);
    const last = out.steps[out.steps.length - 1]!;
    const holders = last.blocks.filter((b) => b.owner);
    const mode = holders.length && r() < 0.5 ? 'start' : pick(r, ['largest', 'internal'] as const);
    const target = holders.length ? pick(r, holders) : undefined;
    const value = mode === 'start' && target ? target.start : mode === 'largest' ? out.largestFree : out.internal;
    return {
      prompt: [`A buddy system manages ${total} KB of memory with a smallest block of ${min} KB, all free at the start.`, `In order: ${ops.join(', ')} (sizes in KB). A request goes to the lowest-addressed smallest block that fits.`],
      ask:
        mode === 'start' && target
          ? `Start address (KB) of the block that ${target.owner} holds at the end`
          : mode === 'largest'
            ? 'Size of the largest free block at the end (KB)'
            : 'Total internal fragmentation at the end (KB)',
      kind: 'number',
      value,
      tolerance: 0.01,
      answer: String(value),
      hint: 'Round each request up to a power of two, split the smallest free block that fits in halves, and merge a freed block with its buddy whenever the buddy is free.',
      working: [...out.steps.slice(1).map((x) => `${x.label}: ${x.note}`), out.answer],
    };
  },
  spearman(r) {
    const n = int(r, 5, 8);
    const ties = r() < 0.4;
    const distinct = (lo: number, hi: number) => {
      const out: number[] = [];
      while (out.length < n) {
        const v = int(r, lo, hi);
        if (!out.includes(v)) out.push(v);
      }
      return out;
    };
    const x = distinct(30, 95);
    if (ties) x[int(r, 1, n - 1)] = x[0]!;
    const y = distinct(20, 90);
    const out = solveSpearman({ x, y });
    const askSum = !ties && r() < 0.4;
    return {
      prompt: [`Marks of ${n} students in two subjects: first ${x.join(', ')}; second ${y.join(', ')}.`, ties ? 'Tied marks share the average of their ranks; use the correction (m³ − m)/12 for each tie.' : 'No marks are tied.'],
      ask: askSum ? 'Σd², the sum of the squared rank differences' : 'Spearman’s rank correlation coefficient ρ (3 decimal places)',
      kind: 'number',
      value: askSum ? out.sumD2 : out.rho,
      tolerance: askSum ? 0.01 : 0.002,
      answer: askSum ? String(out.sumD2) : out.rho.toFixed(3),
      hint: 'Rank each list on its own (largest = 1), take d = rank difference for every student, then ρ = 1 − 6(Σd² + CF)/(n(n² − 1)).',
      working: [`Ranks of the first marks: ${out.rx.join(', ')}; of the second: ${out.ry.join(', ')}.`, `d² = ${out.d2.join(', ')}, so Σd² = ${out.sumD2}${out.correction ? ` and CF = ${out.correction}` : ''}.`, out.answer],
    };
  },
  mdp(r) {
    const rows = [
      ['.', '.', '.', String(pick(r, [5, 10, 20] as const))],
      ['.', pick(r, ['#', '.'] as const), '.', String(-pick(r, [5, 10] as const))],
      ['S', '.', '.', '.'],
    ];
    const discounted = r() < 0.7;
    const gamma = discounted ? pick(r, [0.5, 0.8, 0.9] as const) : 1;
    const step = discounted ? pick(r, [0, -1] as const) : -pick(r, [1, 2] as const);
    const out = solveMdp(parseMdp(rows.map((x) => x.join(' ')).join(' / '), String(gamma), String(step), '0').values!);
    const v = out.values[2]![0]!;
    return {
      prompt: [
        `A grid world, top row first (S start, # wall, numbers are exits with that reward): ${rows.map((x) => x.join(' ')).join(' / ')}.`,
        `Moves are certain (no noise), every move from an ordinary cell earns ${step}, and γ = ${gamma}. Value iteration has settled.`,
      ],
      ask: 'V(S), the value of the start cell',
      kind: 'number',
      value: v,
      tolerance: 0.01,
      answer: String(Number(v.toFixed(4))),
      hint: 'An exit is worth its reward. Each other cell is worth the step reward plus γ times its best neighbour, so work backwards from the exits.',
      working: [`Best moves: ${out.policy.map((row) => row.map((m) => (m ? MDP_ARROW[m] : '·')).join(' ')).join(' / ')}.`, out.answer],
    };
  },
  extrema(r) {
    let a = 0;
    let b = 0;
    let c = 0;
    while (4 * a * c - b * b === 0) {
      a = pick(r, [-3, -2, -1, 1, 2, 3] as const);
      c = pick(r, [-3, -2, -1, 1, 2, 3] as const);
      b = int(r, -3, 3);
    }
    const px = int(r, -3, 3);
    const py = int(r, -3, 3);
    const d = -(2 * a * px + b * py);
    const e = -(b * px + 2 * c * py);
    const g = int(r, -5, 5);
    const k = int(r, 1, 8);
    const constrained = r() < 0.4 && a + c - b !== 0;
    const out = solveExtrema({ coef: [a, b, c, d, e, g], ...(constrained ? { line: [1, 1, k] as [number, number, number] } : {}) });
    const pt = constrained ? out.constrained!.point! : out.point!;
    const m = (x: number) => String(x).replace('-', '−');
    const v = pt.f;
    return {
      prompt: [`f(x, y) = ${out.fText}.`, constrained ? `Find the stationary point of f on the line x + y = ${k} with a Lagrange multiplier.` : 'Find its stationary point and classify it with the second-derivative test.'],
      ask: constrained ? `The value of f at that point on x + y = ${k}` : 'The value of f at the stationary point',
      kind: 'number',
      value: v,
      tolerance: 0.01,
      answer: String(Number(v.toFixed(4))),
      hint: constrained
        ? 'Solve f_x = λ, f_y = λ and x + y = k together (here ∇g = (1, 1)), then put the point into f.'
        : 'Solve f_x = 0 and f_y = 0 together, put the point into f, then use r = f_xx, s = f_xy, t = f_yy and rt − s² to classify it.',
      working: [`f_x = ${out.fxText}, f_y = ${out.fyText}; r = ${m(out.r)}, s = ${m(out.s)}, t = ${m(out.t)}, rt − s² = ${m(out.disc)}.`, out.answer],
    };
  },
  induction(r) {
    const poles = pick(r, [2, 4, 6, 8] as const);
    const hz = pick(r, [50, 50, 60] as const);
    const ns = (120 * hz) / poles;
    const slipPct = int(r, 2, 6);
    const rpm = (ns * (100 - slipPct)) / 100;
    const r2 = pick(r, [0.02, 0.03, 0.05, 0.1, 0.2] as const);
    const x2 = pick(r, [0.4, 0.5, 0.8, 1] as const);
    const e2 = pick(r, [50, 60, 80, 100, 120] as const);
    const out = solveInduction({ poles, hz, e2, r2, x2, rpm });
    const which = pick(r, ['rpmMax', 'torque', 'rotorHz'] as const);
    const v = which === 'rpmMax' ? out.rpmMax : which === 'torque' ? out.torque : out.rotorHz;
    return {
      prompt: [
        `A 3-phase, ${poles}-pole, ${hz} Hz induction motor runs at ${rpm} rpm.`,
        `Per phase of the rotor at standstill: E2 = ${e2} V, R2 = ${r2} Ω, X2 = ${x2} Ω. Neglect the stator impedance.`,
      ],
      ask: which === 'rpmMax' ? 'Speed at maximum torque, in rpm' : which === 'torque' ? 'Torque at this speed, in N·m' : 'Frequency of the rotor current, in Hz',
      kind: 'number',
      value: v,
      tolerance: which === 'torque' ? Math.max(0.05, Math.abs(v) * 0.005) : 0.05,
      answer: String(Number(v.toFixed(2))),
      hint:
        which === 'rpmMax'
          ? 'Ns = 120f/P; the torque is largest at slip s_m = R2/X2, so the speed is Ns(1 − s_m).'
          : which === 'torque'
            ? 'Find s = (Ns − N)/Ns and ωs = 2πNs/60, then T = 3sE2²R2 / (ωs(R2² + (sX2)²)).'
            : 'Find the slip s = (Ns − N)/Ns; the rotor current alternates at s × f.',
      working: [`Ns = 120 × ${hz} / ${poles} = ${ns} rpm, s = (${ns} − ${rpm}) / ${ns} = ${slipPct / 100}.`, out.answer],
    };
  },
  seqana(r) {
    const circuits = [
      "DA = AX + BX; DB = A'X; Y = (A + B)X'",
      "DA = A'X + BX'; DB = AX; Y = AB'",
      "JA = B; KA = BX'; JB = X'; KB = A ^ X; Y = AB",
      "JA = X; KA = B; JB = A'; KB = X'; Y = A'BX",
      "TA = BX; TB = X; Y = AB",
      "TA = A'X + B; TB = A + X'; Y = BX",
    ] as const;
    const text = pick(r, circuits);
    const start = pick(r, ['00', '01', '10', '11'] as const);
    const seq = Array.from({ length: int(r, 3, 5) }, () => pick(r, [0, 1] as const));
    const equations = text.split(';').map((p) => {
      const [name, rhs] = p.split('=');
      return { name: name!.trim(), text: rhs!.trim() };
    });
    const out = solveSeqAnalysis({ equations, start, inputs: seq });
    const askState = pick(r, [true, false] as const);
    const prompt = [`A clocked circuit with flip-flops A and B and input X: ${text}.`, `It starts in AB = ${start} and receives x = ${seq.join(' ')}, one bit per clock.`];
    if (askState) {
      const last = out.steps.at(-1)!.next;
      return {
        prompt,
        ask: 'State AB after the last clock (two bits)',
        kind: 'text',
        answer: last,
        hint: 'For each clock, work out the flip-flop inputs from the present state and x, then apply D: Q+ = D, T: Q+ = T ⊕ Q, or JK: Q+ = JQ\' + K\'Q.',
        working: [out.answer],
      };
    }
    const ones = out.outputs.filter((v) => v === 1).length;
    return {
      prompt,
      ask: 'How many of the clocks give Y = 1?',
      kind: 'number',
      value: ones,
      tolerance: 0,
      answer: String(ones),
      hint: 'Y is worked out from the present state (and x, for a Mealy output) before each clock edge; then move to the next state.',
      working: [out.answer],
    };
  },
  laplace(r) {
    const pool = [0, -1, -2, -3, -4, -5];
    const count = pick(r, [2, 3] as const);
    const chosen: number[] = [];
    while (chosen.length < count) {
      const p = pick(r, pool);
      if (!chosen.includes(p)) chosen.push(p);
    }
    const num = count === 2 ? [int(r, 1, 4), int(r, 1, 9)] : pick(r, [[1, int(r, 1, 9)], [int(r, 1, 9)], [1, int(r, 0, 5), int(r, 1, 9)]] as const).slice();
    chosen.sort((a, b) => b - a);
    const out = solveLaplace({ num, poles: chosen.map((re) => ({ re, im: 0 })) });
    const which = chosen.includes(0) ? pick(r, ['coef', 'at1', 'final'] as const) : pick(r, ['coef', 'at1'] as const);
    const prompt = [`${out.fText}`, 'Find f(t) by partial fractions.'];
    if (which === 'coef') {
      const term = pick(r, out.terms);
      const p = term.pole.re;
      return {
        prompt,
        ask: p === 0 ? 'The constant term of f(t) (the residue at s = 0)' : `The coefficient of e^(−${p === -1 ? '' : -p}t) in f(t)`,
        kind: 'number',
        value: term.a,
        tolerance: Math.max(0.005, Math.abs(term.a) * 0.002),
        answer: sig4(term.a).replace('−', '-'),
        hint: 'Cover-up rule: the coefficient of 1/(s − p) is N(p) divided by the other factors of the denominator, all evaluated at s = p.',
        working: [out.terms.map((t) => t.fraction).join(' + '), out.answer],
      };
    }
    if (which === 'final') {
      const v = out.final ?? 0;
      return {
        prompt,
        ask: 'The final value of f(t) as t → ∞',
        kind: 'number',
        value: v,
        tolerance: Math.max(0.005, Math.abs(v) * 0.002),
        answer: sig4(v).replace('−', '-'),
        hint: 'The other poles are in the left half-plane and the pole at 0 is simple, so the final value theorem applies: lim sF(s) as s → 0.',
        working: [out.finalNote, out.answer],
      };
    }
    const v = laplaceAt(out.terms, 1);
    return {
      prompt,
      ask: 'f(1), the value at t = 1 s (to 3 decimal places)',
      kind: 'number',
      value: v,
      tolerance: Math.max(0.002, Math.abs(v) * 0.002),
      answer: v.toFixed(3),
      hint: 'Split F(s) into A/(s − p) terms with the cover-up rule, invert each to Ae^(pt), then put t = 1.',
      working: [out.answer],
    };
  },
  arqsim(r) {
    let frames = int(r, 6, 12);
    let window = int(r, 2, 5);
    let k = int(r, 3, 7);
    let out = solveArqSim({ frames, window, every: k, lost: [] });
    // Skip the rare cases where Go-Back-N's resends always land on lost transmissions.
    while (!out.gbn.finished || !out.sr.finished) {
      frames = int(r, 6, 12);
      window = int(r, 2, 5);
      k = int(r, 3, 7);
      out = solveArqSim({ frames, window, every: k, lost: [] });
    }
    const gbn = pick(r, [true, false] as const);
    const v = gbn ? out.gbn.total : out.sr.total;
    return {
      prompt: [`A sender has ${frames} frames to send with ${gbn ? 'Go-Back-N' : 'Selective Repeat'} and a window of ${window}. Every ${ordinal(k)} transmission is lost (ACKs are never lost).`],
      ask: 'How many transmissions are made in all, counting resends?',
      kind: 'number',
      value: v,
      tolerance: 0,
      answer: String(v),
      hint: gbn
        ? 'Keep sending while the window allows; when it is full, the oldest unacknowledged frame times out and that frame and every one after it are sent again. Count every transmission, including lost ones.'
        : 'Only the lost frames are sent again, so the total is the number of frames plus the number of lost transmissions; keep counting, because resends can be lost too.',
      working: [out.answer],
    };
  },
  mgl(r) {
    const tree = 'DB: A1 A2; A1: Fa Fb; A2: Fc; Fa: ra1 ra2; Fb: rb1; Fc: rc1 rc2';
    const treeText = 'Lock tree: database DB → areas A1, A2 → files Fa, Fb (in A1) and Fc (in A2) → records ra1, ra2 (Fa), rb1 (Fb), rc1, rc2 (Fc).';
    const nodes = ['DB', 'A1', 'A2', 'Fa', 'Fb', 'Fc', 'ra1', 'ra2', 'rb1', 'rc1', 'rc2'];
    const steps = (text: string) =>
      text.split(';').map((p) => {
        const [tx, mode, node] = p.trim().split(' ');
        return { kind: 'lock' as const, tx: tx!, mode: mode as (typeof MGL_MODES)[number], node: node! };
      });
    const kind = pick(r, ['ancestor', 'granted', 'upgrade'] as const);
    if (kind === 'ancestor') {
      const mode = pick(r, ['S', 'X', 'SIX', 'IS', 'IX'] as const);
      const node = pick(r, ['ra1', 'ra2', 'rb1', 'rc1', 'Fa', 'Fb', 'Fc'] as const);
      const out = solveMgl({ tree, steps: steps(`T1 ${mode} ${node}`) });
      const area = node.startsWith('rc') || node === 'Fc' ? 'A2' : 'A1';
      const v = out.rows[0]!.locks[area]!.T1!;
      return { prompt: [treeText, `T1 asks for ${mode} on ${node}; nobody else holds a lock.`], ask: `Which lock must T1 hold on ${area} first? (IS, IX, S, SIX or X)`, kind: 'text', answer: v, hint: 'S and IS need IS on every ancestor; X, IX and SIX need IX on every ancestor.', working: [out.rows[0]!.note] };
    }
    if (kind === 'granted') {
      const m1 = pick(r, MGL_MODES);
      const m2 = pick(r, MGL_MODES);
      const n1 = pick(r, nodes);
      // Mostly a node on the same branch as n1 (itself, above or below it), where clashes happen.
      const up: Record<string, string> = { A1: 'DB', A2: 'DB', Fa: 'A1', Fb: 'A1', Fc: 'A2', ra1: 'Fa', ra2: 'Fa', rb1: 'Fb', rc1: 'Fc', rc2: 'Fc' };
      const onPath = (a: string, b: string) => {
        for (let x: string | undefined = b; x; x = up[x]) if (x === a) return true;
        return false;
      };
      const branch = nodes.filter((n) => onPath(n, n1) || onPath(n1, n));
      const n2 = r() < 0.65 ? pick(r, branch) : pick(r, nodes);
      const out = solveMgl({ tree, steps: steps(`T1 ${m1} ${n1}; T2 ${m2} ${n2}`) });
      const yes = out.rows[1]!.note.startsWith('Granted');
      return { prompt: [treeText, `T1 holds ${m1} on ${n1} (with its intention locks above).`, `T2 now asks for ${m2} on ${n2}.`], ask: 'Is T2 granted at once? (yes or no)', kind: 'text', answer: yes ? 'yes' : 'no', hint: 'Walk from DB down to the node: T2 needs IS or IX on each ancestor and its own mode on the node. Check each against T1\'s lock there with the compatibility matrix.', working: [out.rows[0]!.note, out.rows[1]!.note] };
    }
    const first = pick(r, ['S Fa', 'S ra1', 'IS Fa', 'S Fb', 'S rb1'] as const);
    const file = first.includes('b') ? 'Fb' : 'Fa';
    const second = pick(r, file === 'Fa' ? (['X ra2', 'X ra1', 'IX ra2'] as const) : (['X rb1'] as const));
    const out = solveMgl({ tree, steps: steps(`T1 ${first}; T1 ${second}`) });
    const v = out.rows[1]!.locks[file]!.T1!;
    return { prompt: [treeText, `T1 locks ${first.replace(' ', ' on ')}, then asks for ${second.replace(' ', ' on ')}.`], ask: `Which lock does T1 hold on ${file} afterwards? (IS, IX, S, SIX or X)`, kind: 'text', answer: v, hint: 'A transaction keeps the weakest mode that covers both needs: IS with IX gives IX, and S with IX gives SIX.', working: out.rows.map((x) => x.note) };
  },
  prufer(r) {
    const n = int(r, 5, 8);
    const code = Array.from({ length: n - 2 }, () => int(r, 1, n));
    const tree = solvePrufer({ mode: 'decode', n, edges: [], code });
    const kind = pick(r, ['encode', 'degree', 'neighbour'] as const);
    if (kind === 'encode') {
      return {
        prompt: [`A labelled tree on ${n} vertices has the edges ${tree.edges.map(showEdge).join(', ')}.`],
        ask: `Its Prüfer code (${n - 2} numbers, such as ${Array.from({ length: n - 2 }, (_, i) => i + 1).join(' ')})`,
        kind: 'text',
        answer: code.join(' '),
        hint: 'Again and again, remove the leaf with the smallest label and write down its neighbour, until two vertices are left.',
        working: solvePrufer({ mode: 'encode', n, edges: tree.edges, code: [] }).steps.map((s) => s.note),
      };
    }
    if (kind === 'degree') {
      const v = int(r, 1, n);
      return {
        prompt: [`A labelled tree on ${n} vertices has the Prüfer code ${showCode(code)}.`],
        ask: `The degree of vertex ${v}`,
        kind: 'number',
        value: tree.degree[v]!,
        tolerance: 0,
        answer: String(tree.degree[v]),
        hint: 'A vertex appears in the Prüfer code one time fewer than its degree, so degree = 1 + (number of times it appears).',
        working: [`${v} appears ${code.filter((x) => x === v).length} time(s), so its degree is ${tree.degree[v]}.`, tree.answer],
      };
    }
    const first = tree.steps[0]!;
    return {
      prompt: [`Decode the Prüfer code ${showCode(code)} into a labelled tree on ${n} vertices.`],
      ask: `The first edge joins the smallest leaf to ${first.other}. Which vertex is that leaf?`,
      kind: 'number',
      value: first.leaf,
      tolerance: 0,
      answer: String(first.leaf),
      hint: 'The leaves of the tree are exactly the vertices that do not appear in the code. Take the smallest of them.',
      working: [first.note, tree.answer],
    };
  },
  opprec(r) {
    const ops = ['+', '-', '*', '/', '^'] as const;
    const kind = pick(r, ['relation', 'first', 'steps'] as const);
    if (kind === 'relation') {
      const a = pick(r, ops);
      const b = pick(r, ops);
      const rel = opPrecRelation(a, b);
      return {
        prompt: ['Grammar: E → E + E | E − E | E * E | E / E | E ^ E | ( E ) | id, with ^ highest and right-associative, * and / next, + and − lowest, the others left-associative.', `The topmost terminal on the stack is ${a.replace('-', '−')} and the next input is ${b.replace('-', '−')}.`],
        ask: 'The relation: type < for ⋖ (shift) or > for ⋗ (reduce)',
        kind: 'text',
        answer: rel === '⋖' ? '<' : '>',
        hint: 'Higher precedence on the stack reduces first (⋗). Equal precedence: left-associative reduces (⋗), right-associative shifts (⋖).',
        working: [`${a.replace('-', '−')} ${rel} ${b.replace('-', '−')}`],
      };
    }
    const names = ['a', 'b', 'c', 'd'];
    const n = int(r, 3, 4);
    const chosen = Array.from({ length: n - 1 }, () => pick(r, ops));
    const text = names.slice(0, n).map((v, i) => (i ? `${chosen[i - 1]} ${v}` : v)).join(' ');
    const out = solveOpPrec(parseOpPrec(text).values!);
    const shown = text.replace(/-/g, '−');
    if (kind === 'first') {
      const first = out.reductions.find((x) => x.startsWith('E → E '))!;
      const op = first.split(' ')[3]!;
      return {
        prompt: [`Parse ${shown} with an operator-precedence parser (^ highest and right-associative, then * and /, then + and −).`],
        ask: 'Which operator is reduced first (E → E op E)?',
        kind: 'text',
        answer: op === '−' ? '-' : op,
        hint: 'Shift while the top terminal ⋖ the input; the first ⋗ that meets an operator with E on both sides reduces it.',
        working: out.rows.filter((x) => x.action === 'reduce').map((x) => x.note),
      };
    }
    return {
      prompt: [`Parse ${shown} with an operator-precedence parser, counting every shift, every reduction (including E → id) and the final accept.`],
      ask: 'How many steps does the parse take?',
      kind: 'number',
      value: out.rows.length,
      tolerance: 0,
      answer: String(out.rows.length),
      hint: `Every token is shifted once (${out.shifts} shifts), every id and every operator is reduced once, and accept is one more step.`,
      working: [out.answer],
    };
  },
  micro(r) {
    const names = ['ALU', 'Bus in', 'Bus out', 'Memory', 'Shifter', 'Registers'];
    const count = int(r, 3, 4);
    const fields = names.slice(0, count).map((name) => ({ name, signals: int(r, 2, 20) }));
    const conditions = pick(r, [2, 4, 5, 8, 10] as const);
    const words = pick(r, [128, 256, 512, 1024, 2048] as const);
    const out = solveMicro({ fields, conditions, words, noneCode: true });
    const prompt = [
      `A microprogrammed control unit has ${out.signals} control signals in ${count} groups of mutually exclusive signals: ${fields.map((f) => `${f.name} ${f.signals}`).join(', ')}.`,
      `It chooses among ${conditions} branch conditions and its control memory holds ${words} microinstructions, each with a next-address field. Each encoded field keeps one code for "no signal".`,
    ];
    const kind = pick(r, ['vertical', 'horizontal', 'memory'] as const);
    const v = kind === 'vertical' ? out.vertical : kind === 'horizontal' ? out.horizontal : out.verticalMemory;
    return {
      prompt,
      ask: kind === 'vertical' ? 'Bits in one vertical (encoded) microinstruction' : kind === 'horizontal' ? 'Bits in one horizontal microinstruction' : 'Size of the control memory in bits with vertical microinstructions',
      kind: 'number',
      value: v,
      tolerance: 0,
      answer: String(v),
      hint: 'Horizontal: one bit per signal. Encoded: ⌈log₂(k + 1)⌉ bits for a field of k signals. Add ⌈log₂ conditions⌉ and ⌈log₂ words⌉ bits for the condition and address fields.',
      working: [...out.rows.map((f) => f.note), `Condition field ${out.condBits} bits, address field ${out.addrBits} bits.`, out.answer],
    };
  },
  dre(r) {
    const names = pick(r, [
      ['Design review', 'Code inspection', 'Unit test', 'System test'],
      ['Requirements review', 'Design review', 'Testing'],
      ['Code review', 'Integration test', 'Acceptance test'],
      ['Inspection', 'Unit test', 'Integration test', 'System test', 'Beta test'],
    ] as const);
    const found = names.map(() => int(r, 2, 40));
    const field = int(r, 1, 15);
    const kloc = pick(r, [2, 4, 5, 8, 10, 12.5, 20, 25] as const);
    const out = solveDre(parseDre(names.map((n, i) => `${n} ${found[i]}`).join('\n'), String(field), String(kloc)).values!);
    const k = int(r, 0, names.length - 1);
    const ask = pick(r, ['overall', 'overall', 'step', 'density'] as const);
    const value = ask === 'overall' ? out.dre! * 100 : ask === 'step' ? out.rows[k]!.dre! * 100 : out.deliveredDensity;
    return {
      prompt: [
        `Defects found in each step before release: ${names.map((n, i) => `${n} ${found[i]}`).join(', ')}.`,
        `Users found ${field} more defects after release. The product is ${kloc} KLOC.`,
      ],
      ask: ask === 'overall' ? 'Overall defect removal efficiency (%)' : ask === 'step' ? `DRE of ${names[k]} (%), taking the next step's finds as its escapes` : 'Delivered defect density (defects per KLOC)',
      kind: 'number',
      value,
      tolerance: ask === 'density' ? Math.max(0.006, value * 0.005) : 0.06,
      answer: String(Math.round(value * 100) / 100),
      hint: 'Overall DRE = E / (E + D). Step DRE_i = E_i / (E_i + E_(i+1)); the last step uses the defects found after release. Delivered density = D / KLOC.',
      working: out.steps,
    };
  },
  superposition(r) {
    const v1 = pick(r, [6, 10, 12, 18, 20, 24] as const);
    const v2 = pick(r, [0, 4, 5, 6, 9, 12, -6] as const);
    const is = v2 === 0 ? pick(r, [1, 2, 3] as const) : pick(r, [0, 0, 1] as const);
    const r1 = pick(r, [1, 2, 3, 4, 5, 6] as const);
    const r2 = pick(r, [2, 3, 4, 6, 8] as const);
    const r3 = pick(r, [2, 3, 4, 6, 10, 12] as const);
    const out = solveSuperposition(parseSuperposition(String(v1), String(r1), String(v2), String(r2), String(r3), String(is)).values!);
    const ask = pick(r, ['total', 'part', 'va'] as const);
    const value = ask === 'total' ? out.total.i3 : ask === 'part' ? out.cases[0]!.i3 : out.total.va;
    return {
      prompt: [
        `V1 = ${v1} V behind R1 = ${r1} Ω and V2 = ${v2 < 0 ? '−' + -v2 : v2} V behind R2 = ${r2} Ω both feed node A; R3 = ${r3} Ω joins A to the common negative line${is ? `, and a ${is} A current source pushes current into A` : ''}.`,
        'Use superposition: switch off the other sources (voltage sources shorted, current sources opened).',
      ],
      ask: ask === 'total' ? 'Current down through R3 with all sources (A)' : ask === 'part' ? 'Current down through R3 due to V1 alone (A)' : 'Voltage of node A with all sources (V)',
      kind: 'number',
      value,
      tolerance: Math.max(0.006, Math.abs(value) * 0.005),
      answer: String(Math.round(value * 1000) / 1000),
      hint: 'With one source on: V_A = (its V/R or its current) ÷ (1/R1 + 1/R2 + 1/R3). Then I3 = V_A/R3. Add the parts from each source.',
      working: out.steps,
    };
  },
  workingset(r) {
    const n = int(r, 12, 16);
    const pages = int(r, 4, 6);
    const refs = Array.from({ length: n }, () => int(r, 1, pages));
    const delta = int(r, 3, 5);
    const t = int(r, delta + 1, n);
    const out = solveWorkingSet(parseWorkingSet(refs.join(' '), String(delta), String(t), '3').values!);
    const ask = pick(r, ['wss', 'wss', 'faults', 'peak'] as const);
    const value = ask === 'wss' ? out.set.length : ask === 'faults' ? out.faultCount : out.peak;
    return {
      prompt: [`Page reference string: ${refs.join(' ')}.`, `Working-set window Δ = ${delta} references (time t counts references from 1).`],
      ask: ask === 'wss' ? `Working-set size WSS at t = ${t}` : ask === 'faults' ? 'Page faults with working-set replacement (a page faults if it was not used in the previous Δ references)' : 'Largest working-set size over the whole string',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'WS(t, Δ) is the set of distinct pages among the last Δ references up to and including t.',
      working: [...out.steps.slice(0, 4), `WS at t = ${t}: ${workingSetText(out.set)}.`],
    };
  },
  vecfield(r) {
    const mono = ['x', 'y', 'x^2', 'y^2', 'x*y', 'x^2*y', 'x*y^2'] as const;
    const term = (avoid?: string) => {
      const k = pick(r, [-3, -2, -1, 1, 2, 3] as const);
      const m = pick(r, mono.filter((x) => x !== avoid));
      return { k, m, text: `${k === 1 ? '' : k === -1 ? '-' : k}${k === 1 || k === -1 ? m : `*${m}`}` };
    };
    const two = () => {
      const a = term();
      return [a, term(a.m)];
    };
    const join = (ts: { text: string }[]) => ts.map((t, i) => (i === 0 || t.text.startsWith('-') ? t.text : `+${t.text}`)).join(' ').replace(/ \+/g, ' + ').replace(/ -/g, ' - ');
    const pText = join(two());
    const qText = join(two());
    const x0 = int(r, -2, 3);
    const y0 = int(r, -2, 3);
    const out = solveVecField(parseVecField(pText, qText, String(x0), String(y0)).values!);
    const ask = pick(r, ['div', 'curl'] as const);
    const value = ask === 'div' ? out.div : out.curl;
    const show = (t: string) => t.replace(/\*/g, '').replace(/-/g, '−');
    return {
      prompt: [`F = P i + Q j with P = ${show(pText)} and Q = ${show(qText)}.`],
      ask: ask === 'div' ? `div F at (${show(String(x0))}, ${show(String(y0))})` : `The k component of curl F at (${show(String(x0))}, ${show(String(y0))})`,
      kind: 'number',
      value,
      tolerance: 0.001,
      answer: String(Math.round(value * 1000) / 1000),
      hint: 'div F = ∂P/∂x + ∂Q/∂y. curl F = (∂Q/∂x − ∂P/∂y) k.',
      working: out.steps.slice(0, 3),
    };
  },
  buckingham(r) {
    const problems = [
      { what: 'Drag force F on a sphere', vars: 'F: M L T^-2\nρ: M L^-3\nV: L T^-1\nD: L\nμ: M L^-1 T^-1', rep: 'ρ V D' },
      { what: 'Pressure drop Δp in a pipe', vars: 'Δp: M L^-1 T^-2\nD: L\nℓ: L\nV: L T^-1\nρ: M L^-3\nμ: M L^-1 T^-1', rep: 'D V ρ' },
      { what: 'Power P of a pump', vars: 'P: M L^2 T^-3\nQ: L^3 T^-1\nρ: M L^-3\ng: L T^-2\nH: L', rep: 'ρ g H' },
      { what: 'Discharge Q over a weir', vars: 'Q: L^3 T^-1\nH: L\ng: L T^-2\nb: L', rep: 'H g' },
      { what: 'Period t of a pendulum', vars: 't: T\nm: M\nℓ: L\ng: L T^-2', rep: 'm ℓ g' },
      { what: 'Thrust F of a propeller', vars: 'F: M L T^-2\nD: L\nV: L T^-1\nN: T^-1\nρ: M L^-3\nμ: M L^-1 T^-1', rep: 'D V ρ' },
    ] as const;
    const pr = pick(r, problems);
    const p = parseBuckingham(pr.vars, pr.rep).values!;
    const out = solveBuckingham(p);
    const ask = pick(r, ['count', 'exp', 'exp'] as const);
    const g = int(r, 0, out.groups.length - 1);
    const j = int(r, 0, out.repeating.length - 1);
    const value = ask === 'count' ? out.groups.length : buckinghamFracValue(out.groups[g]!.exps[j]!);
    return {
      prompt: [
        `${pr.what} depends on: ${p.vars.map((v) => `${v.name} [${buckinghamDimText(v.dims)}]`).join(', ')}.`,
        `Use the Buckingham π theorem with repeating variables ${out.repeating.join(', ')}.`,
      ],
      ask: ask === 'count' ? 'Number of dimensionless π groups' : `Power of ${out.repeating[j]} in the π group built on ${out.groups[g]!.base}`,
      kind: 'number',
      value,
      tolerance: 0.001,
      answer: String(Math.round(value * 1000) / 1000),
      hint: 'Groups = variables − rank of the dimension matrix. For a group X · R1^a · R2^b · …, make the total power of each of M, L, T zero and solve for a, b, ….',
      working: out.steps.slice(1),
    };
  },
  stp(r) {
    const names = ['A', 'B', 'C', 'D', 'E'].slice(0, int(r, 4, 5));
    const ids = names.map((_, i) => (i + 1) * 4096);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = int(r, 0, i);
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    }
    const costs = [2, 4, 19] as const;
    const links: string[] = [];
    const has = (a: string, b: string) => links.some((l) => l.startsWith(`${a}-${b} `) || l.startsWith(`${b}-${a} `));
    for (let i = 1; i < names.length; i++) links.push(`${names[int(r, 0, i - 1)]}-${names[i]} ${pick(r, costs)}`);
    for (let k = 0; k < 6 && links.length < names.length + 1; k++) {
      const a = names[int(r, 0, names.length - 1)]!;
      const b = names[int(r, 0, names.length - 1)]!;
      if (a !== b && !has(a, b)) links.push(`${a}-${b} ${pick(r, costs)}`);
    }
    const bridges = names.map((n, i) => `${n} ${ids[i]}`).join(', ');
    const out = solveStp(parseStp(bridges, links.join(', ')).values!);
    const others = out.bridges.filter((b) => b.name !== out.root);
    const who = pick(r, others);
    const ask = pick(r, ['cost', 'cost', 'blocked'] as const);
    const value = ask === 'cost' ? who.cost : out.blocked;
    return {
      prompt: [`Bridges and IDs: ${bridges}.`, `Links and costs: ${links.join(', ')}. Run the 802.1D spanning tree protocol.`],
      ask: ask === 'cost' ? `Root path cost of bridge ${who.name}` : 'Number of links left blocked',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'The lowest ID is the root. Root path cost = cheapest total cost to the root. Blocked links = links − (bridges − 1).',
      working: out.steps,
    };
  },
  fourbar(r) {
    let out = solveFourbar({ a: 40, b: 120, c: 80, d: 100, theta2: 60, omega2: 1, circuit: 'open' });
    for (let k = 0; k < 50; k++) {
      const a = pick(r, [20, 25, 30, 40] as const);
      const d = pick(r, [80, 90, 100, 120] as const);
      const b = pick(r, [90, 100, 110, 120, 130] as const);
      const c = pick(r, [60, 70, 80, 90] as const);
      const theta2 = pick(r, [30, 45, 60, 90, 120, 135, 150] as const);
      const t = solveFourbar({ a, b, c, d, theta2, omega2: 1, circuit: 'open' });
      if (t.kind === 'crank-rocker' && t.muRange[0] > 15 && t.pose) {
        out = t;
        break;
      }
    }
    const { a, b, c, d, theta2 } = out.input;
    const ask = pick(r, ['theta4', 'mu', 'ratio'] as const);
    const raw = ask === 'theta4' ? out.pose!.theta4 : ask === 'mu' ? out.pose!.mu : out.rocker!.timeRatio;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`A four-bar linkage has crank a = ${a} mm, coupler b = ${b} mm, output link c = ${c} mm and frame d = ${d} mm (O2 at the origin, O4 at (${d}, 0)).`, ask === 'ratio' ? 'The crank turns at a steady speed.' : `The crank is at θ2 = ${theta2}° on the open circuit (B above the line from A to O4).`],
      ask: ask === 'theta4' ? 'Output link angle θ4 in degrees' : ask === 'mu' ? 'Transmission angle μ in degrees' : 'Time ratio of the rocker (slower stroke ÷ faster stroke)',
      kind: 'number',
      value,
      tolerance: ask === 'ratio' ? 0.01 : 0.5,
      answer: String(value),
      hint: ask === 'theta4' ? 'Find A = (a cos θ2, a sin θ2), then B where the circles of radius b about A and c about O4 meet; θ4 is the angle of O4B.' : ask === 'mu' ? 'cos μ = (b² + c² − AO4²) ÷ 2bc, with AO4² = a² + d² − 2ad cos θ2.' : 'The rocker is at its extremes when crank and coupler line up (O2B = b + a and b − a). Compare the crank angles turned between them.',
      working: ask === 'ratio' ? [out.lines[0]!, out.lines.at(-1)!] : [out.lines[2]!, out.lines[3]!],
    };
  },
  hclust(r) {
    const xs: number[] = [];
    while (xs.length < 5) {
      const v = int(r, 0, 30);
      if (!xs.includes(v)) xs.push(v);
    }
    const linkage = pick(r, ['single', 'complete', 'average'] as const);
    const out = solveHclust({ points: xs.map((x) => [x]), linkage, metric: 'euclidean', k: 2 });
    const ask = pick(r, ['last', 'second', 'size'] as const);
    const raw = ask === 'last' ? out.merges.at(-1)!.height : ask === 'second' ? out.merges[1]!.height : Math.max(...out.cut.map((c) => c.length));
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`Points on a line: ${xs.map((x, i) => `${hcLabel(i)} = ${x}`).join(', ')}.`, `Cluster them bottom-up with ${HC_LINKAGE_INFO[linkage].name.toLowerCase()} (${HC_LINKAGE_INFO[linkage].rule}).`],
      ask: ask === 'last' ? 'Height (distance) of the final merge' : ask === 'second' ? 'Height (distance) of the second merge' : 'Number of points in the bigger cluster when the tree is cut into 2 clusters',
      kind: 'number',
      value,
      tolerance: ask === 'size' ? 0 : 0.01,
      answer: String(value),
      hint: 'Merge the closest pair of clusters, update the distances with the linkage rule, and repeat. Cutting into 2 clusters undoes the final merge.',
      working: out.lines.slice(1),
    };
  },
  sthazard(r) {
    const n = pick(r, [3, 3, 4] as const);
    const vars = STHAZARD_VARS.slice(0, n);
    let out = solveSthazard({ vars: ['A', 'B', 'C'], terms: [[1, 0, null], [null, 1, 1]] });
    for (let k = 0; k < 30; k++) {
      const terms = Array.from({ length: int(r, 2, 3) }, () => vars.map(() => pick(r, [0, 1, null, null] as const)) as (0 | 1 | null)[]).filter((t) => t.filter((v) => v !== null).length >= 2);
      if (terms.length < 2) continue;
      const t = solveSthazard({ vars, terms });
      out = t;
      if (t.hazards.length || r() < 0.3) break;
    }
    const ask = pick(r, ['hazards', 'added'] as const);
    const value = ask === 'hazards' ? out.hazards.length : out.added.length;
    return {
      prompt: [`A two-level AND-OR circuit computes F = ${sthazardSop(out.input.terms, out.input.vars)}.`, 'Look for static-1 hazards: neighbouring 1-cells of the K-map that no single product term covers.'],
      ask: ask === 'hazards' ? 'Number of pairs of neighbouring 1-cells with a static-1 hazard' : 'Number of consensus terms needed to remove every static-1 hazard',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Mark the 1-cells of every term on a K-map. For each pair of 1-cells that differ in one variable, check whether one term covers both. Each uncovered pair is fixed by the consensus of the two terms; one consensus term can fix several pairs.',
      working: out.lines.filter((l) => !l.startsWith('Simulated')),
    };
  },
  proptest(r) {
    const n = pick(r, [100, 200, 250, 400, 500, 625] as const);
    const p0 = pick(r, [0.1, 0.2, 0.25, 0.4, 0.5, 0.6] as const);
    const x = Math.max(1, Math.round(n * p0) + int(r, -12, 12));
    const ask = pick(r, ['z', 'z', 'size'] as const);
    const margin = pick(r, [0.02, 0.03, 0.04, 0.05] as const);
    const out = solveProp({ x, n, p0, tail: 'two', alpha: 0.05, margin });
    const value = ask === 'z' ? Number(out.z.toPrecision(4)) : out.sizeSafe!;
    return {
      prompt:
        ask === 'z'
          ? [`A claim says a proportion p₀ = ${p0}. In a sample of ${n}, ${x} have the property.`, 'Test H₀: p = p₀ against p ≠ p₀ with the normal approximation.']
          : [`How large a sample is needed to estimate a proportion to within ±${margin} with 95% confidence?`, 'Nothing is known about p, so use the safe guess p = 0.5 and z = 1.96.'],
      ask: ask === 'z' ? 'Test statistic z' : 'Smallest sample size n',
      kind: 'number',
      value,
      tolerance: ask === 'z' ? 0.01 : 0,
      answer: String(value),
      hint: ask === 'z' ? 'p̂ = x/n and SE = √(p₀(1 − p₀)/n) under H₀; then z = (p̂ − p₀)/SE.' : 'n = z²p(1 − p)/E², always rounded up.',
      working: ask === 'z' ? out.lines.slice(0, 3) : [out.lines.at(-1)!],
    };
  },
  firwin(r) {
    const n = pick(r, [7, 9, 11, 15, 21] as const);
    const fs = pick(r, [1000, 8000, 16000] as const);
    const fc = fs * pick(r, [0.1, 0.125, 0.2, 0.25, 0.3] as const);
    const type = pick(r, ['lowpass', 'lowpass', 'highpass'] as const);
    const window = pick(r, ['rect', 'hann', 'hamming', 'blackman'] as const);
    const out = solveFirwin({ n, fs, fc, type, window });
    const k = out.alpha + pick(r, [1, 2] as const);
    const tap = out.taps[k]!;
    const ask = pick(r, ['ideal', 'h'] as const);
    const raw = ask === 'ideal' ? tap.ideal : tap.h;
    // sin(kπ) is exactly 0 on paper; keep floating-point dust out of the answer.
    const value = Math.abs(raw) < 1e-9 ? 0 : Number(raw.toPrecision(4));
    return {
      prompt: [`Design a ${n}-tap linear-phase ${type === 'lowpass' ? 'low-pass' : 'high-pass'} FIR filter with cut-off ${fc} Hz at a sampling rate of ${fs} Hz.`, `Use the ${FIR_WINDOWS[window].name} window: ${FIR_WINDOWS[window].formula}.`],
      ask: ask === 'ideal' ? `Ideal coefficient h_d[${k}]` : `Windowed coefficient h[${k}] = h_d[${k}] × w[${k}]`,
      kind: 'number',
      value,
      tolerance: Math.max(0.0005, Math.abs(value) * 0.002),
      answer: String(value),
      hint: `α = (N − 1)/2 and ωc = 2π fc/fs. Low-pass: h_d[n] = sin(ωc(n − α))/(π(n − α)); high-pass: δ[n − α] minus that.`,
      working: [out.lines[0]!, out.lines[1]!, `h_d[${k}] = ${showFir(tap.ideal)}, w[${k}] = ${showFir(tap.w)}, h[${k}] = ${showFir(tap.h)}`],
    };
  },
  linhash(r) {
    const initial = pick(r, [2, 2, 3, 4] as const);
    const keys: number[] = [];
    const count = int(r, 6, 9);
    while (keys.length < count) {
      const k = int(r, 1, 60);
      if (!keys.includes(k)) keys.push(k);
    }
    const out = solveLinhash({ keys, initial, capacity: 2 });
    const kind = pick(r, ['buckets', 'next', 'where'] as const);
    const probe = keys[keys.length - 1]!;
    const where = out.final.buckets.find((b) => b.keys.includes(probe))!.index;
    const value = kind === 'buckets' ? out.final.buckets.length : kind === 'next' ? out.final.next : where;
    return {
      prompt: [
        `The keys ${keys.join(', ')} are inserted in this order into a linear hash file that starts with N = ${initial} empty buckets, level 0 and next = 0. Each primary page holds 2 keys and h_i(k) = k mod (${initial} × 2^i).`,
        'Whenever an insert puts a key on an overflow page, bucket next splits and next moves on; after a full round the level rises and next goes back to 0.',
        kind === 'buckets' ? 'How many buckets are there after the last insert?' : kind === 'next' ? 'What is the value of next after the last insert?' : `Which bucket number holds ${probe} after the last insert?`,
      ],
      ask: kind === 'buckets' ? 'Number of buckets' : kind === 'next' ? 'next' : `Bucket of ${probe}`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Hash with h_level; if the result is below next, that bucket has already split, so use h_(level+1). An overflow anywhere splits bucket next, not the bucket that overflowed.',
      working: [out.answer, out.final.summary + '.'],
    };
  },
  interleave(r) {
    const modules = pick(r, [2, 4, 8] as const);
    const time = int(r, 2, 6);
    const kind = pick(r, ['low', 'low', 'high'] as const);
    const bits = 6;
    const per = 64 / modules;
    const n = int(r, 4, 8);
    const pattern = pick(r, ['consecutive', 'stride'] as const);
    const startAt = int(r, 0, 20);
    const stride = pattern === 'consecutive' ? 1 : pick(r, [2, modules, per] as const);
    const addresses = Array.from({ length: n }, (_, i) => (startAt + i * stride) % 64);
    const out = solveInterleave({ modules, bits, kind, time, addresses });
    const ask = pick(r, ['total', 'total', 'module'] as const);
    const probe = addresses[n - 1]!;
    const value = ask === 'total' ? out.total : out.accesses[n - 1]!.module;
    return {
      prompt: [
        `A 64-word memory (6-bit addresses) is built from ${modules} modules with ${kind}-order interleaving. Each module is busy for ${time} cycles per access.`,
        `The processor reads the addresses ${addresses.join(', ')} in this order, issuing at most one request per cycle (the first at cycle 0) and waiting while the module it needs is busy.`,
        ask === 'total' ? 'How many cycles until the last read finishes?' : `Which module holds address ${probe}?`,
      ],
      ask: ask === 'total' ? 'Total cycles' : `Module of address ${probe}`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: kind === 'low' ? 'Low-order: module = address mod M. A request starts at the later of one cycle after the previous request and the time its module becomes free.' : `High-order: module = address div ${per}. A request starts at the later of one cycle after the previous request and the time its module becomes free.`,
      working: [out.layout + '.', ...out.accesses.map((a) => `${a.address} → module ${a.module}, cycles ${a.start}–${a.end}`), out.answer],
    };
  },
  liveness(r) {
    const v = ['a', 'b', 'c', 'd', 'x', 'y'];
    const two = () => {
      const p = pick(r, v);
      let q = pick(r, v);
      while (q === p) q = pick(r, v);
      return `${p} ${pick(r, ['+', '-', '*'] as const)} ${q}`;
    };
    const loop = r() < 0.5;
    const body = Array.from({ length: int(r, 3, 5) }, () => `${pick(r, v)} = ${r() < 0.75 ? two() : String(int(r, 0, 9))}`);
    const lines = loop ? [...body, `if ${pick(r, v)} < ${pick(r, v)} goto ${int(r, 1, 2)}`, `return ${pick(r, v)}`] : [...body, `return ${pick(r, v)}`];
    const out = solveLiveness(parseLiveness(lines.join('\n'), '').values!);
    const k = int(r, 1, lines.length - 1);
    const which = pick(r, ['in', 'out'] as const);
    const set = which === 'in' ? out.in[k - 1]! : out.out[k - 1]!;
    return {
      prompt: ['Three-address code, one statement per line (lines numbered from 1):', ...lines.map((l, i) => `${i + 1}: ${l}`), 'Nothing is live after the program returns.', `How many variables are live ${which === 'in' ? 'on entry to' : 'on exit from'} line ${k}?`],
      ask: `|${which.toUpperCase()}[${k}]|`,
      kind: 'number',
      value: set.length,
      tolerance: 0,
      answer: String(set.length),
      hint: 'Work backwards: OUT[n] is the union of IN over the successors, and IN[n] = use[n] ∪ (OUT[n] − def[n]). Repeat until nothing changes.',
      working: [`${which.toUpperCase()}[${k}] = {${set.join(', ')}}`, ...lines.map((l, i) => `${i + 1}: IN {${out.in[i]!.join(', ')}}, OUT {${out.out[i]!.join(', ')}}`)],
    };
  },
  coverage(r) {
    const p = pick(r, COVERAGE_PROGRAMS);
    const tests = Array.from({ length: int(r, 1, 3) }, () => `${int(r, -4, 4)}, ${int(r, -4, 4)}`).join('; ');
    const out = solveCoverage(parseCoverage(p.id, tests).values!);
    const which = pick(r, ['statement', 'branch', 'path'] as const);
    const m = which === 'statement' ? out.statements : which === 'branch' ? out.branches : out.pathCov;
    const unit = which === 'statement' ? 'nodes' : which === 'branch' ? 'decision outcomes' : 'entry-to-exit paths';
    return {
      prompt: [`Program "${p.name}" (inputs x and y), one node per line:`, ...p.nodes.map((n) => `${n.id}: ${n.code}${n.kind === 'stmt' ? `  → ${n.next}` : n.kind === 'if' ? `  → true ${n.t}, false ${n.f}` : ''}`), `Tests (x, y): ${tests.replace(/-/g, '−')}.`, `What ${which} coverage do these tests reach, in per cent?`],
      ask: `${which[0]!.toUpperCase()}${which.slice(1)} coverage (%)`,
      kind: 'number',
      value: m.pct,
      tolerance: 0.5,
      answer: String(m.pct),
      hint: `Trace each test through the graph and count the ${unit} it reaches, then divide by all the ${unit} (${m.total}).`,
      working: [...out.runs.map((x) => `(${x.x}, ${x.y}): ${x.path.join(' → ')}`), `${m.covered} of ${m.total} ${unit} = ${m.pct}%`],
    };
  },
  isomorph(r) {
    const n = int(r, 4, 5);
    const pairs: [number, number][] = [];
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (r() < 0.5) pairs.push([a, b]);
    if (pairs.length < 2) pairs.push([0, 1], [1, 2]);
    const edges = pairs.filter((p, i) => pairs.findIndex((q) => q[0] === p[0] && q[1] === p[1]) === i);
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = int(r, 0, i);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    let hEdges = edges.map(([a, b]) => [Math.min(order[a]!, order[b]!), Math.max(order[a]!, order[b]!)] as [number, number]);
    if (r() < 0.4 && edges.length < (n * (n - 1)) / 2) {
      const free: [number, number][] = [];
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (!hEdges.some(([p, q]) => p === a && q === b)) free.push([a, b]);
      hEdges = [...hEdges.slice(1), pick(r, free)];
    }
    const g = { vertices: Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i)), edges };
    const h = { vertices: Array.from({ length: n }, (_, i) => String(i + 1)), edges: hEdges };
    const out = solveIsomorphism({ g, h });
    const list = (s: typeof g) => s.edges.map(([a, b]) => `${s.vertices[a]}-${s.vertices[b]}`).join(', ');
    return {
      prompt: [`Graph G: ${list(g)}.`, `Graph H: ${list(h)}.`, 'An isomorphism is a one-to-one pairing of the vertices of G with those of H that keeps every edge and every non-edge.'],
      ask: 'How many isomorphisms are there from G to H? (Type 0 if they are not isomorphic.)',
      kind: 'number',
      value: out.count,
      tolerance: 0,
      answer: String(out.count),
      hint: 'First compare the invariants (edges, degree sequence, triangles). If they agree, pair each vertex only with a vertex of the same degree and check the edges between paired vertices.',
      working: [...out.invariants.map((i) => `${i.name}: ${i.g} against ${i.h}`), out.answer],
    };
  },
  dbscan(r) {
    const xs: number[] = [];
    while (xs.length < 8) {
      const v = int(r, 0, 30);
      if (!xs.includes(v)) xs.push(v);
    }
    const eps = int(r, 2, 4);
    const minPts = pick(r, [2, 3, 3, 4] as const);
    const out = solveDbscan({ points: xs.map((x) => [x]), eps, minPts, metric: 'euclidean' });
    const ask = pick(r, ['clusters', 'noise', 'core', 'border'] as const);
    const value = ask === 'clusters' ? out.clusters.length : ask === 'noise' ? out.noise.length : out.kinds.filter((k) => k === ask).length;
    return {
      prompt: [`Points on a line: ${xs.map((x, i) => `P${i + 1} = ${x}`).join(', ')}.`, `Run DBSCAN with ε = ${eps} and MinPts = ${minPts} (a point counts itself, and a distance equal to ε is inside).`],
      ask: ask === 'clusters' ? 'How many clusters are found?' : ask === 'noise' ? 'How many points are noise?' : ask === 'core' ? 'How many core points are there?' : 'How many border points are there?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'For each point count the points within ε of it, itself included. A point with at least MinPts is core. Core points within ε of each other share a cluster; a non-core point within ε of a core point is a border point; the rest are noise.',
      working: [out.neighbours.map((nb, i) => `P${i + 1}: ${nb.length} within ε (${out.kinds[i]})`).join('; '), out.answer],
    };
  },
  peterson(r) {
    const algo = pick(r, ['peterson', 'peterson', 'peterson', 'turn'] as const);
    const steps = Array.from({ length: int(r, 6, 9) }, () => (r() < 0.5 ? 0 : 1) as 0 | 1);
    const turn = (r() < 0.5 ? 0 : 1) as 0 | 1;
    const out = solvePeterson({ algo, steps, turn });
    const ask = pick(r, ['turn', 'waits', 'entries'] as const);
    const value = ask === 'turn' ? out.rows.at(-1)!.state.turn : ask === 'waits' ? out.waits : out.entries[0] + out.entries[1];
    const code = MUTEX_ALGOS[algo].lines.slice(1).join('; ');
    return {
      prompt: [`Two processes P0 and P1 run ${MUTEX_ALGOS[algo].name.toLowerCase()}: ${code}. Both start in their remainder section with flags false and turn = ${turn}.`, `One line runs per step (a busy-wait test that fails counts as one step), in this order: ${steps.map((x) => `P${x}`).join(' ')}.`],
      ask: ask === 'turn' ? 'What is the value of turn after the last step?' : ask === 'waits' ? 'How many steps were busy-waits?' : 'How many times in total did a process enter the critical section?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Trace pc, flag[0], flag[1] and turn after every step. Leaving the remainder section is one step; each line of the entry code is one step; leaving the critical section is one step.',
      working: out.rows.map((x) => `${x.step}. ${x.note}`),
    };
  },
  qm(r) {
    const n = pick(r, [3, 4, 4] as const);
    const size = 2 ** n;
    let minterms: number[] = [];
    while (minterms.length < 2 || minterms.length === size) minterms = [...Array(size).keys()].filter(() => r() < 0.45);
    const dontCares = n === 4 ? [...Array(size).keys()].filter((v) => !minterms.includes(v) && r() < 0.12) : [];
    const out = solveQm({ n, minterms, dontCares });
    const ask = pick(r, ['primes', 'essential', 'literals'] as const);
    const value = ask === 'primes' ? out.primes.length : ask === 'essential' ? out.essential.length : out.literals;
    return {
      prompt: [`F(${out.vars.join(', ')}) = Σm(${minterms.join(', ')})${dontCares.length ? ` + d(${dontCares.join(', ')})` : ''}.`, 'Minimise it with the Quine–McCluskey method.'],
      ask: ask === 'primes' ? 'How many prime implicants are there?' : ask === 'essential' ? 'How many essential prime implicants are there?' : 'How many literals are in the minimal sum of products?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: "Group the terms by their number of 1s, combine neighbours that differ in one bit, and repeat; unticked terms are prime implicants. A minterm covered by only one prime makes that prime essential. Don't-cares help combine but need not be covered.",
      working: [`Prime implicants: ${out.primes.map((p) => `${p.term} (${p.cells.join(', ')})`).join('; ')}.`, `Essential: ${out.essential.map((e) => out.primes.find((p) => p.name === e.prime)!.term).join(', ') || 'none'}.`, out.answer],
    };
  },
  cam(r) {
    const law = pick(r, ['shm', 'uaccel', 'cycloidal', 'uniform'] as const);
    const h = pick(r, [20, 25, 30, 40, 50] as const);
    const rise = pick(r, [90, 100, 120, 150] as const);
    const rpm = pick(r, [120, 200, 240, 300, 360] as const);
    const ask = law === 'uniform' ? pick(r, ['v', 's'] as const) : pick(r, ['v', 'a', 's'] as const);
    const theta = pick(r, [rise / 4, rise / 3, rise / 2, (2 * rise) / 3] as const);
    const out = solveCam({ h, rb: 40, rise, dwell: 30, ret: 120, riseLaw: law, returnLaw: 'shm', rpm, theta });
    const raw = ask === 'v' ? out.risePeak.vMax : ask === 'a' ? out.risePeak.aMax : out.at.s;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`A disc cam turning at ${rpm} rpm lifts a radial follower ${h} mm over ${rise}° of cam rotation with ${CAM_LAW_NAMES[law]} motion.`],
      ask: ask === 'v' ? 'Largest follower speed during the rise, in m/s' : ask === 'a' ? 'Largest follower acceleration during the rise, in m/s²' : `Follower lift after the cam has turned ${Number(theta.toPrecision(4))}°, in mm`,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.01),
      answer: String(value),
      hint: ask === 's' ? 'With u = θ ÷ β: uniform s = hu; SHM s = h(1 − cos πu) ÷ 2; uniform acceleration s = 2hu² up to half-way; cycloidal s = h(u − sin 2πu ÷ 2π).' : 'Work in radians with ω = 2πN ÷ 60. Uniform: v = hω/β. SHM: v = πhω/2β, a = π²hω²/2β². Uniform acceleration: v = 2hω/β, a = 4hω²/β². Cycloidal: v = 2hω/β, a = 2πhω²/β². Divide mm by 1000 for m.',
      working: ask === 's' ? [out.lines[4]!] : [out.lines[0]!, out.lines[2]!],
    };
  },
  zener(r) {
    const vz = pick(r, [5, 6, 9, 10, 12] as const);
    const vinMin = vz + pick(r, [3, 4, 5, 6] as const);
    const vinMax = vinMin + pick(r, [2, 4, 5, 6] as const);
    const rs = pick(r, [100, 150, 200, 220, 250] as const);
    const rl = pick(r, [500, 680, 1000, 1200, 2000] as const);
    const izMinMa = pick(r, [1, 2, 5] as const);
    const out = solveZener({ vinMin, vinMax, vz, rs, rl, izMinMa, pzMax: 1 });
    const ask = out.low.status === 'off' ? 'vl' : pick(r, ['iz', 'pz', 'rsmax'] as const);
    const raw = ask === 'vl' ? out.low.vl : ask === 'iz' ? out.low.iz : ask === 'pz' ? out.high.pz : (vinMin - vz) / (izMinMa / 1000 + vz / rl);
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`A ${vz} V Zener diode (Iz(min) = ${izMinMa} mA, ideal) regulates the voltage across a ${rl} Ω load. It is fed from a supply of ${vinMin} to ${vinMax} V through a series resistor Rs = ${rs} Ω.`],
      ask: ask === 'vl' ? `Load voltage at ${vinMin} V, in volts` : ask === 'iz' ? `Zener current at ${vinMin} V, in mA` : ask === 'pz' ? `Zener power at ${vinMax} V, in watts` : 'Largest Rs that still gives Iz(min) at the lowest input, in ohms',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.01),
      answer: String(value),
      hint: 'First check the diode conducts: Vin × RL ÷ (Rs + RL) must reach Vz. Then Is = (Vin − Vz) ÷ Rs, IL = Vz ÷ RL, Iz = Is − IL and Pz = Vz × Iz. For the largest Rs, set Iz = Iz(min) at the lowest input: Rs = (Vin(min) − Vz) ÷ (Iz(min) + IL).',
      working: ask === 'pz' ? [out.lines[2]!] : ask === 'rsmax' ? [out.lines[1]!, `Rs(max) = (${vinMin} − ${vz}) ÷ (${izMinMa} mA + ${Number((vz / rl * 1000).toPrecision(4))} mA) = ${value} Ω`] : [out.lines[1]!],
    };
  },
  radiation(r) {
    const t1 = pick(r, [500, 600, 700, 800, 1000] as const);
    const t2 = pick(r, [300, 350, 400] as const);
    const e1 = pick(r, [0.3, 0.5, 0.6, 0.8, 0.9] as const);
    const e2 = pick(r, [0.2, 0.4, 0.5, 0.7] as const);
    const kind = pick(r, ['plates', 'shield', 'enclosure'] as const);
    const es = pick(r, [0.05, 0.1, 0.2] as const);
    const out = solveRadiation({ geometry: kind === 'enclosure' ? 'enclosure' : 'plates', t1, t2, e1, e2, r1: 0.05, r2: 0, shields: kind === 'shield' ? 1 : 0, es: kind === 'shield' ? es : 1 });
    const value = Number(out.q.toPrecision(4));
    return {
      prompt:
        kind === 'enclosure'
          ? [`A small sphere of radius 5 cm and emissivity ${e1} at ${t1} K hangs in a large room whose walls are at ${t2} K.`]
          : [`Two large parallel plates are at ${t1} K (ε = ${e1}) and ${t2} K (ε = ${e2}).`, ...(kind === 'shield' ? [`A thin radiation shield with emissivity ${es} on both sides is placed between them.`] : [])],
      ask: kind === 'enclosure' ? 'Net radiation from the sphere, in W' : 'Net radiation between the plates, in W/m²',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.01),
      answer: String(value),
      hint: kind === 'enclosure' ? 'A small body in a large enclosure: Q = εσA(T1⁴ − T2⁴), with A = 4πr² and σ = 5.67×10⁻⁸ W/m²K⁴.' : 'q = σ(T1⁴ − T2⁴) ÷ (1/ε1 + 1/ε2 − 1); each shield adds 2/εs − 1 to the denominator.',
      working: out.lines.slice(0, 3),
    };
  },
  butter(r) {
    const kind = pick(r, ['lowpass', 'highpass'] as const);
    const fp = pick(r, [500, 1000, 2000, 4000] as const);
    const factor = pick(r, [1.5, 2, 2.5, 3, 4] as const);
    const fs = kind === 'lowpass' ? fp * factor : fp / factor;
    const ap = pick(r, [0.5, 1, 2, 3] as const);
    const as = pick(r, [20, 30, 40, 50] as const);
    const out = solveButterworth({ kind, fp, fs, ap, as });
    const ask = pick(r, ['n', 'fc'] as const);
    const value = ask === 'n' ? out.n : Number(out.fc.toPrecision(4));
    return {
      prompt: [`Design an analog Butterworth ${kind === 'lowpass' ? 'low-pass' : 'high-pass'} filter: at most ${ap} dB of loss at fp = ${fp} Hz and at least ${as} dB at fs = ${Number(fs.toPrecision(4))} Hz.`],
      ask: ask === 'n' ? 'Least order n' : 'Cutoff frequency fc (Hz) that meets the passband exactly, using the least order',
      kind: 'number',
      value,
      tolerance: ask === 'n' ? 0 : Math.max(0.5, value * 0.005),
      answer: String(value),
      hint: `n ≥ log10((10^(As/10) − 1) ÷ (10^(Ap/10) − 1)) ÷ (2 log10 of ${kind === 'lowpass' ? 'fs/fp' : 'fp/fs'}), rounded up. Then fc = fp ${kind === 'lowpass' ? '÷' : '×'} (10^(Ap/10) − 1)^(1/2n).`,
      working: out.lines.slice(0, 3),
    };
  },
  ftest(r) {
    const sample = (len: number, spread: number) => {
      for (;;) {
        const base = int(r, 20, 40);
        const xs = Array.from({ length: len }, () => base + int(r, -spread, spread));
        if (new Set(xs).size > 1) return xs;
      }
    };
    const a = sample(pick(r, [5, 6, 7] as const), pick(r, [2, 3, 4] as const));
    const b = sample(pick(r, [5, 6, 7] as const), pick(r, [3, 5, 7] as const));
    const varOf = (xs: number[]) => {
      const m = xs.reduce((s, x) => s + x, 0) / xs.length;
      return xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1);
    };
    const out = solveFTest({ n1: a.length, v1: varOf(a), n2: b.length, v2: varOf(b), data1: a, data2: b, tail: 'two', alpha: 0.05 });
    const ask = pick(r, ['v1', 'v2', 'f'] as const);
    const raw = ask === 'v1' ? out.input.v1 : ask === 'v2' ? out.input.v2 : out.f;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`Sample 1: ${a.join(', ')}.`, `Sample 2: ${b.join(', ')}.`, 'Test whether the two population variances are equal (two-tailed F-test).'],
      ask: ask === 'f' ? 'F ratio (larger sample variance on top)' : `Sample variance s² of sample ${ask === 'v1' ? 1 : 2} (divide by n − 1)`,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.005),
      answer: String(value),
      hint: 's² = Σ(x − x̄)² ÷ (n − 1) for each sample. For a two-tailed test put the larger variance on top, so F ≥ 1, with (n − 1) of that sample as the numerator degrees of freedom.',
      working: [out.lines[1]!.text, out.lines[2]!.text],
    };
  },
  burndown(r) {
    const days = pick(r, [5, 8, 10, 10, 15] as const);
    const points = pick(r, [30, 40, 50, 60] as const);
    const k = int(r, 2, days - 2);
    const left: number[] = [];
    let cur: number = points;
    for (let i = 0; i < k; i++) left.push((cur = Math.max(1, cur - int(r, 1, Math.ceil((2 * points) / days)))));
    const out = solveBurndown({ points, days, remaining: left });
    const ask = pick(r, ['rate', 'finish', 'needed', 'diff'] as const);
    const raw = ask === 'rate' ? out.rate : ask === 'finish' ? out.finishDay! : ask === 'needed' ? out.needed! : out.rows[k - 1]!.diff;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`A team commits to ${points} story points in a ${days}-day sprint.`, `Points left at the end of each day so far: ${left.join(', ')}.`],
      ask: ask === 'rate' ? 'Average points burned per day so far' : ask === 'finish' ? 'Day the sprint finishes at the average rate so far' : ask === 'needed' ? `Points per day needed to finish on day ${days}` : `Ideal left minus actual left after day ${k} (positive = ahead)`,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.005),
      answer: String(value),
      hint: 'Ideal left after day d = points × (1 − d ÷ days). Rate = (points − left) ÷ days passed; finishing day = days passed + left ÷ rate; needed rate = left ÷ days remaining.',
      working: out.lines.slice(0, 5),
    };
  },
  writepol(r) {
    const lines = pick(r, [2, 4] as const);
    const blockWords = pick(r, [1, 2, 4, 8] as const);
    const hit = pick(r, ['wt', 'wb'] as const);
    const miss = hit === 'wt' ? pick(r, ['nwa', 'nwa', 'wa'] as const) : pick(r, ['wa', 'wa', 'nwa'] as const);
    const accesses = Array.from({ length: int(r, 6, 9) }, () => ({ op: r() < 0.5 ? ('R' as const) : ('W' as const), block: int(r, 0, 2 * lines + 1) }));
    const out = solveWritePolicy({ lines, blockWords, accesses, hit, miss });
    const ask = pick(r, ['hits', 'writes', 'words'] as const);
    const value = ask === 'hits' ? out.summary.hits : ask === 'writes' ? out.summary.writes : out.summary.words;
    return {
      prompt: [
        `A direct-mapped cache has ${lines} lines and ${blockWords} word${blockWords === 1 ? '' : 's'} per block; block b goes to line b mod ${lines}. It starts empty.`,
        `Policy: ${writePolicyName(hit, miss).toLowerCase()}. Accesses (R = read, W = write one word of the block): ${accesses.map((a) => `${a.op}${a.block}`).join(' ')}.`,
      ],
      ask: ask === 'hits' ? 'Number of cache hits' : ask === 'writes' ? 'Number of writes to main memory (word writes and block write-backs)' : 'Words moved over the bus (a block fetch or write-back moves a whole block, a word write moves 1)',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Write-through sends every write that updates the cache to memory; write-back only marks the line dirty and writes the block back when it is replaced. Write-allocate fetches the block on a write miss; no-write-allocate writes the word straight to memory and leaves the cache alone.',
      working: out.rows.map((x) => `${x.step}. ${x.note}`).concat([`Hits ${out.summary.hits}, block fetches ${out.summary.reads}, memory writes ${out.summary.writes}, words ${out.summary.words}.`]),
    };
  },
  gram(r) {
    const dim = pick(r, [2, 3] as const);
    const n = dim === 2 ? 2 : pick(r, [2, 3] as const);
    let vectors: number[][];
    let out: ReturnType<typeof solveGramSchmidt>;
    do {
      vectors = Array.from({ length: n }, () => Array.from({ length: dim }, () => int(r, -4, 4)));
      out = solveGramSchmidt({ vectors });
    } while (out.rank < n);
    const last = out.steps[n - 1]!;
    const ask = pick(r, ['coef', 'norm', 'comp'] as const);
    const d = int(r, 0, dim - 1);
    const axis = ['first', 'second', 'third'][d]!;
    const raw = ask === 'coef' ? last.coeffs[0]!.c : ask === 'norm' ? last.norm : last.u[d]!;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`Apply Gram–Schmidt (no normalising until the end) to ${vectors.map((v, i) => `v${i + 1} = ${showGsVector(v)}`).join(', ')}.`, `u1 = v1, and each later u is v minus its projections on the earlier u's.`],
      ask: ask === 'coef' ? `Coefficient v${n}·u1 ÷ u1·u1 used to build u${n}` : ask === 'norm' ? `Length ‖u${n}‖` : `The ${axis} component of u${n}`,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.005),
      answer: String(value),
      hint: 'uk = vk − Σ (vk·uj ÷ uj·uj) uj over the earlier u’s; the length is the square root of the sum of squared components.',
      working: out.steps.map((s) => s.note),
    };
  },
  twopc(r) {
    const n = int(r, 2, 5);
    const votes = Array.from({ length: n }, () => r() < 0.75);
    const failure = pick<TpcFailure>(r, ['none', 'none', 'participant', 'before', 'after']);
    const crashed = failure === 'participant' ? int(r, 1, n) : 0;
    const out = solveTwoPc({ votes, failure, crashed });
    const what =
      failure === 'none'
        ? 'Nothing fails.'
        : failure === 'participant'
          ? `P${crashed} crashes before it votes (C times out); it recovers later.`
          : failure === 'before'
            ? 'C crashes after collecting the votes, before it logs a decision, and recovers later.'
            : 'C crashes just after logging its decision, before sending it, and recovers later.';
    const ask = pick(r, ['outcome', 'messages', 'blocked'] as const);
    const prompt = [`A coordinator C runs two-phase commit for T with ${n} participants.`, `Votes: ${votes.map((v, i) => `P${i + 1} ${v ? 'READY' : 'NO'}`).join(', ')}.`, what];
    const hint = 'T commits only if every participant votes READY and C logs <commit T>. A missing vote counts as NO; a coordinator with no decision in its log aborts on recovery. Messages: PREPARE, the vote, the decision and an ACK per participant.';
    const working = out.steps.map((s) => `${s.step}. ${s.note}`);
    if (ask === 'outcome')
      return { prompt, ask: 'Final outcome of T (COMMIT or ABORT)', kind: 'text', answer: out.decision.toUpperCase(), hint, working };
    const value = ask === 'messages' ? out.messages : out.blocked.length;
    return {
      prompt,
      ask: ask === 'messages' ? 'Total messages exchanged until C writes <complete T>' : 'How many participants are blocked (in doubt) while C is down? (0 if none)',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint,
      working,
    };
  },
  linkstate(r) {
    const names = ['u', 'v', 'w', 'x', 'y', 'z'].slice(0, int(r, 5, 6));
    const links: LsLink[] = [];
    // A random tree keeps every router reachable; a few extra links make choices.
    for (let i = 1; i < names.length; i++) links.push({ a: names[int(r, 0, i - 1)]!, b: names[i]!, cost: int(r, 1, 9) });
    for (let k = 0; k < 3; k++) {
      const a = int(r, 0, names.length - 1);
      const b = int(r, 0, names.length - 1);
      if (a !== b && !links.some((l) => (l.a === names[a] && l.b === names[b]) || (l.a === names[b] && l.b === names[a]))) links.push({ a: names[a]!, b: names[b]!, cost: int(r, 1, 9) });
    }
    const out = solveLinkState({ links, source: 'u' });
    const dest = pick(r, out.routes);
    const ask = pick(r, ['cost', 'cost', 'hop'] as const);
    const prompt = [`Links (cost both ways): ${links.map((l) => `${l.a}-${l.b} ${l.cost}`).join(', ')}.`, 'Router u runs Dijkstra’s link-state algorithm.'];
    const hint = 'Start with D(v) = link cost for neighbours of u and ∞ otherwise. Repeatedly move the router with the least D into N′ and relax its links: D(v) = min(D(v), D(w) + c(w, v)). The next hop is the first router after u on the path.';
    const working = out.steps.map((s) => (s.added ? `Step ${s.step}: ${s.note}` : s.note));
    // Only ask for the next hop when no other neighbour of u gives an equally cheap path.
    const viaOther = links
      .filter((l) => l.a === 'u' || l.b === 'u')
      .some((l) => {
        const h = l.a === 'u' ? l.b : l.a;
        if (h === dest.nextHop) return false;
        const rest = h === dest.dest ? 0 : solveLinkState({ links, source: h }).routes.find((x) => x.dest === dest.dest)?.cost;
        return rest !== undefined && l.cost + rest === dest.cost;
      });
    if (ask === 'hop' && !viaOther) return { prompt, ask: `Next hop in u’s forwarding table for destination ${dest.dest}`, kind: 'text', answer: dest.nextHop, hint, working };
    return { prompt, ask: `Least cost from u to ${dest.dest}`, kind: 'number', value: dest.cost, tolerance: 0, answer: String(dest.cost), hint, working };
  },
  tocnf(r) {
    // A small grammar where A and B may or may not derive ε.
    const sAlts = pick(r, [['AB', 'aSb'], ['ASB', 'a'], ['aA', 'BS', 'b'], ['AbB', 'SS']] as const);
    const aAlts = pick(r, [['aA', 'ε'], ['a', 'BB'], ['aB', 'b'], ['B', 'ab'], ['BA', 'ε']] as const);
    const bAlts = pick(r, [['bB', 'ε'], ['b', 'ε'], ['AA', 'a'], ['Ab', 'ε']] as const);
    const text = `S -> ${sAlts.join(' | ')}\nA -> ${aAlts.join(' | ')}\nB -> ${bAlts.join(' | ')}`;
    const out = solveToCnf(parseToCnf(text).values!);
    const nullable = out.nullable.filter((v) => ['S', 'A', 'B'].includes(v)).sort();
    const prompt = [`Grammar (start symbol S): ${text.split('\n').join('; ')}.`];
    const nullHint = 'A variable is nullable when it has a rule A → ε, or a rule whose body is made only of nullable variables. Repeat until no new variable is found.';
    const nullWork = [`Nullable variables: ${nullable.length ? nullable.join(', ') : 'none'}.`, out.stages.find((x) => x.key === 'eps')!.note];
    // Count the new bodies one rule gives when its nullable symbols are left out in every way.
    const longRule = [...sAlts].map((b) => ({ head: 'S', body: b })).find((x) => [...x.body].filter((c) => nullable.includes(c)).length >= 1 && x.body.length >= 2);
    if (!longRule || pick(r, [true, false])) {
      return { prompt, ask: 'Which of S, A, B are nullable? Letters in alphabetical order, or none', kind: 'text', answer: nullable.length ? nullable.join(', ') : 'none', hint: nullHint, working: nullWork };
    }
    const body = [...longRule.body];
    const spots = body.map((c, i) => (nullable.includes(c) ? i : -1)).filter((i) => i >= 0);
    const bodies = new Set<string>();
    for (let m = 0; m < 1 << spots.length; m++) {
      const w = body.filter((_, i) => !(spots.includes(i) && m & (1 << spots.indexOf(i)))).join('');
      if (w) bodies.add(w);
    }
    return {
      prompt: [...prompt, `While removing ε-rules, the rule S → ${longRule.body} is replaced by one rule for each way of leaving out its nullable symbols.`],
      ask: `How many rules replace S → ${longRule.body}? Count S → ${longRule.body} itself; an empty body is never kept`,
      kind: 'number',
      value: bodies.size,
      tolerance: 0,
      answer: String(bodies.size),
      hint: 'Find the nullable variables first. Each nullable symbol in the body can be kept or left out; list the distinct non-empty bodies.',
      working: [...nullWork.slice(0, 1), `S → ${longRule.body} gives ${[...bodies].join(', ')}: ${bodies.size} rule${bodies.size === 1 ? '' : 's'}.`],
    };
  },
  nhrec(r) {
    // Integer characteristic roots p ≠ q, and a base s for f(n) that is not a root.
    const p = pick(r, [-2, -1, 1, 2, 3] as const);
    const q = pick(r, [2, 3, 4, 5].filter((x) => x !== p));
    const s = pick(r, [2, 3, 4, 5, 6].filter((x) => x !== p && x !== q));
    const k = int(r, 1, 4);
    const c1 = p + q;
    const c2 = -p * q;
    const a0 = int(r, 0, 3);
    const a1 = int(r, 0, 4);
    const out = solveNhRec(parseNhRec(String(c1), String(c2), `${k}*${s}^n`, String(a0), String(a1), '4').values!);
    const sgn = (x: number) => `${x < 0 ? '−' : '+'} ${Math.abs(x)}`;
    const coefOf = (x: number, sym: string, first: boolean) => (x === 0 ? '' : `${first ? (x < 0 ? '−' : '') : x < 0 ? ' − ' : ' + '}${Math.abs(x) === 1 ? '' : Math.abs(x)}${sym}`);
    const rhs = `${coefOf(c1, 'aₙ₋₁', true)}${coefOf(c2, 'aₙ₋₂', c1 === 0)}`;
    const rec = `aₙ = ${rhs} + ${k === 1 ? '' : `${k}·`}${s}ⁿ`;
    const working = [
      `Characteristic equation ${out.characteristic}, roots ${showLinRec(Math.min(p, q))} and ${showLinRec(Math.max(p, q))}; ${s} is not a root, so try aₙ = P·${s}ⁿ.`,
      `Put it in and divide by ${s}ⁿ⁻²: P(${s * s} ${sgn(-c1 * s)} ${sgn(-c2)}) = ${k}·${s * s} = ${k * s * s}, so P = ${showLinRec(out.unknowns[0]!.value)}.`,
      `By the recurrence: ${out.terms.map((t, i) => `${nhSub(i)} = ${showLinRec(t)}`).join(', ')}.`,
    ];
    if (pick(r, [true, false])) {
      const v = out.unknowns[0]!.value;
      return { prompt: [`${rec}.`], ask: `Coefficient P of the particular solution P·${s}ⁿ (to 3 decimal places)`, kind: 'number', value: v, tolerance: 0.001, answer: `${v < 0 ? '−' : ''}${String(Number(Math.abs(v).toFixed(3)))}`, hint: 'Put aₙ = P·sⁿ into the recurrence, divide by sⁿ⁻² and solve for P. This works because s is not a characteristic root.', working };
    }
    return { prompt: [`${rec}, with a0 = ${a0} and a1 = ${a1}.`], ask: 'a4', kind: 'number', value: out.terms[4]!, tolerance: 0, answer: showLinRec(out.terms[4]!).replace(/,/g, ''), hint: 'Apply the recurrence three times: a2 from a1 and a0, then a3, then a4, adding f(n) each time.', working };
  },
  dac(r) {
    const n = pick(r, [4, 5, 6, 8] as const);
    const code = int(r, 1, 2 ** n - 1);
    const bits = code.toString(2).padStart(n, '0');
    const vref = pick(r, [5, 8, 10, 12, 16] as const);
    const type = pick(r, ['r2r', 'weighted'] as const);
    const R = pick(r, [1, 2, 5, 10] as const);
    const rf = type === 'r2r' ? R : pick(r, [R, R / 2]);
    const out = solveDac({ type, bits, vref, r: R, rf });
    const ask = pick(r, ['vout', 'vout', 'step'] as const);
    const value = ask === 'vout' ? out.vout : out.step;
    return {
      prompt: [
        type === 'r2r'
          ? `A ${n}-bit R-2R ladder DAC with Vref = ${vref} V and R = ${R} kΩ feeds an inverting op-amp with Rf = ${R} kΩ.`
          : `A ${n}-bit binary-weighted resistor DAC (MSB resistor ${R} kΩ, each lower bit double) with Vref = ${vref} V feeds an inverting op-amp with Rf = ${sig4(rf)} kΩ.`,
        `The digital input is ${bits}.`,
      ],
      ask: ask === 'vout' ? 'Output voltage Vout (V, with its sign)' : 'Step size, 1 LSB (V)',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.002),
      answer: String(Math.round(value * 10000) / 10000),
      hint:
        type === 'r2r'
          ? 'R-2R: Vout = −Vref·(Rf/R)·D/2ⁿ, where D is the input in decimal. One step is the output for D = 1.'
          : 'Weighted: bit k (MSB = 1) passes Vref/(2^(k−1)·R); Vout = −Rf × the total current = −Vref·(Rf/R)·2D/2ⁿ.',
      working: [`D = ${out.code}.`, out.answer],
    };
  },
  screwjack(r) {
    const d = pick(r, [22, 30, 36, 46, 52] as const);
    const p = pick(r, [4, 5, 6, 8] as const);
    const mu = pick(r, [0.08, 0.1, 0.12, 0.15] as const);
    const w = pick(r, [5000, 8000, 10000, 15000, 20000] as const);
    const out = solveScrewJack({ form: 'square', w, d, p, starts: 1, mu, rc: 0, muC: 0, handle: 300 });
    const choice = pick(r, ['torque', 'eff', 'lower'] as const);
    // Ask for the lowering torque only when the screw is self-locking, so the answer is positive.
    const ask = choice === 'lower' && !out.selfLocking ? 'torque' : choice;
    const value = ask === 'torque' ? out.torqueRaise : ask === 'eff' ? out.efficiency * 100 : out.torqueLower;
    return {
      prompt: [`A single-start square-thread screw jack has a mean diameter of ${d} mm and a pitch of ${p} mm, with μ = ${mu} at the thread. It lifts ${w} N. Ignore collar friction.`],
      ask: ask === 'torque' ? 'Torque to raise the load (N·m)' : ask === 'eff' ? 'Efficiency (%)' : 'Torque to lower the load (N·m)',
      kind: 'number',
      value,
      tolerance: Math.max(0.02, Math.abs(value) * 0.005),
      answer: String(Math.round(value * 100) / 100),
      hint:
        ask === 'eff'
          ? 'tan α = p/(π·d), tan φ = μ; η = tan α / tan(α + φ).'
          : ask === 'torque'
            ? 'tan α = p/(π·d), tan φ = μ; T = W·tan(α + φ)·d/2 (d in metres for N·m).'
            : 'Lowering: T = W·tan(φ − α)·d/2; it is positive because φ > α here (self-locking).',
      working: [`α = ${sig4(out.alpha)}°, φ = ${sig4(out.phi)}°.`, `Raise: P = W·tan(α + φ) = ${sig4(out.pRaise)} N, T = ${sig4(out.torqueRaise)} N·m; η = ${sig4(out.efficiency * 100)} %.`, `Lower: T = ${sig4(out.torqueLower)} N·m.`],
    };
  },
  mlfq(r) {
    const n = 3;
    const arrivals = [0, int(r, 1, 4), int(r, 3, 9)];
    const bursts = Array.from({ length: n }, () => pick(r, [3, 5, 6, 8, 10, 12, 14] as const));
    const quanta = [pick(r, [2, 3, 4] as const), pick(r, [4, 6, 8] as const)];
    const out = solveMlfq({ arrivals, bursts, quanta });
    const k = int(r, 0, n - 1);
    const avg = pick(r, [true, false]);
    const value = avg ? out.avgWaiting : out.processes[k]!.completion;
    return {
      prompt: [
        `Multilevel feedback queue: Q0 round robin with q = ${quanta[0]}, Q1 round robin with q = ${quanta[1]}, Q2 FCFS. New processes join Q0; a process that uses its whole quantum drops one queue; a higher queue preempts a lower one.`,
        `Processes (arrival, burst): ${arrivals.map((a, i) => `P${i + 1} (${a}, ${bursts[i]})`).join(', ')}. At the same instant, new arrivals queue before a demoted process.`,
      ],
      ask: avg ? 'Average waiting time (to 2 decimal places)' : `Completion time of P${k + 1}`,
      kind: 'number',
      value,
      tolerance: avg ? 0.01 : 0,
      answer: avg ? String(Math.round(value * 100) / 100) : String(value),
      hint: 'Draw the Gantt chart one queue at a time: always serve the highest non-empty queue, and move a process down when it uses its whole quantum. Waiting = completion − arrival − burst.',
      working: [out.segments.map((s) => `${s.p < 0 ? 'idle' : `P${s.p + 1}`} ${s.start}–${s.end}${s.p < 0 ? '' : ` (Q${s.queue})`}`).join(', '), out.answer],
    };
  },
  leadlag(r) {
    const ask = pick(r, ['phi', 'wm', 'design'] as const);
    if (ask === 'design') {
      const phi = pick(r, [20, 30, 35, 40, 45, 50, 55, 60] as const);
      const wm = pick(r, [1, 2, 4, 5, 10, 20] as const);
      const out = solveLeadLag({ mode: 'design', first: phi, second: wm });
      return {
        prompt: [`Design a lead network Gc(s) = (1 + T·s)/(1 + a·T·s) that gives a phase lead of ${phi}° at ωm = ${wm} rad/s.`],
        ask: 'a (to 4 decimal places)',
        kind: 'number',
        value: out.a,
        tolerance: 0.0002,
        answer: String(Math.round(out.a * 10000) / 10000),
        hint: 'sin φm = (1 − a)/(1 + a), so a = (1 − sin φm)/(1 + sin φm). Then T = 1/(ωm·√a).',
        working: [`sin ${phi}° = ${sig4(Math.sin((phi * Math.PI) / 180))}, so a = ${sig4(out.a)}.`, `T = 1/(${wm}·√${sig4(out.a)}) = ${sig4(out.T)} s.`, out.answer],
      };
    }
    const lead = pick(r, [true, true, false]);
    const a = lead ? pick(r, [0.05, 0.1, 0.2, 0.25, 0.4, 0.5] as const) : pick(r, [2, 4, 5, 10, 20] as const);
    const T = pick(r, [0.1, 0.2, 0.5, 1, 2, 5] as const);
    const out = solveLeadLag({ mode: 'analyse', first: T, second: a });
    const value = ask === 'phi' ? Math.abs(out.phiM) : out.wM;
    return {
      prompt: [`Gc(s) = (1 + ${T}s)/(1 + ${sig4(a * T)}s), a ${lead ? 'lead' : 'lag'} network with T = ${T} s and a = ${a}.`],
      ask: ask === 'phi' ? `Largest phase ${lead ? 'lead' : 'lag'} (degrees)` : 'Frequency ωm of the largest phase shift (rad/s)',
      kind: 'number',
      value,
      tolerance: ask === 'phi' ? 0.1 : Math.max(0.002, value * 0.005),
      answer: String(Math.round(value * 1000) / 1000),
      hint: ask === 'phi' ? 'φm = asin((1 − a)/(1 + a)); for a lag network a > 1 and the angle is a lag.' : 'ωm = 1/(T·√a), the geometric mean of the two corner frequencies 1/T and 1/(aT).',
      working: [`Corners at 1/T = ${sig4(1 / T)} and 1/(aT) = ${sig4(1 / (a * T))} rad/s.`, out.answer],
    };
  },
  pipes(r) {
    const mode = pick(r, ['series', 'parallel'] as const);
    const n = pick(r, [2, 3] as const);
    const lengths = Array.from({ length: n }, () => pick(r, [300, 500, 600, 800, 1000, 1200] as const));
    const diameters = Array.from({ length: n }, () => pick(r, [0.15, 0.2, 0.25, 0.3, 0.4] as const));
    const f = pick(r, [0.015, 0.02, 0.025] as const);
    const q = pick(r, [0.05, 0.08, 0.1, 0.12, 0.15] as const);
    const out = solvePipes({ mode, q, lengths, diameters, f: lengths.map(() => f) });
    const list = lengths.map((L, i) => `${L} m of ${diameters[i]} m pipe`).join(', ');
    const pipe1 = mode === 'parallel' && pick(r, [true, false]);
    const value = pipe1 ? out.pipes[0]!.q : out.headLoss;
    return {
      prompt: [`${n} pipes ${mode === 'series' ? 'in series' : 'in parallel'}: ${list}. Darcy f = ${f} in every pipe; total flow ${q} m³/s; g = 9.81 m/s². Ignore minor losses.`],
      ask: pipe1 ? 'Flow in the first pipe (m³/s, to 4 decimal places)' : 'Head loss between the two ends (m)',
      kind: 'number',
      value,
      tolerance: Math.max(Math.abs(value) * 0.01, pipe1 ? 0.0002 : 0.01),
      answer: pipe1 ? String(Math.round(value * 10000) / 10000) : String(Math.round(value * 100) / 100),
      hint:
        mode === 'series'
          ? 'Same Q in every pipe: hi = 8·f·Li·Q² / (π²·g·di⁵). Add the head losses.'
          : 'Same head loss in every pipe, so Qi ∝ √(di⁵ / (f·Li)). Split Q in that ratio, then h = 8·f·L1·Q1² / (π²·g·d1⁵).',
      working: [...out.pipes.map((p, i) => `Pipe ${i + 1}: Q = ${sig4(p.q)} m³/s, V = ${sig4(p.v)} m/s, h = ${sig4(p.h)} m.`), out.answer],
    };
  },
  mesh(r) {
    const v = [pick(r, [6, 10, 12, 20, 24] as const), pick(r, [0, 4, 5, 6, -6, -10] as const)];
    const own = [pick(r, [1, 2, 3, 4, 5] as const), pick(r, [2, 3, 4, 6] as const)];
    const shared = [pick(r, [2, 3, 4, 6] as const)];
    const out = solveMesh({ v, own, shared });
    const show = (x: number) => (x < 0 ? `−${-x}` : String(x));
    const ask = pick(r, ['i1', 'i2', 'shared'] as const);
    const value = ask === 'i1' ? out.currents[0]! : ask === 'i2' ? out.currents[1]! : out.branches[2]!.current;
    return {
      prompt: [
        `Two meshes side by side, both currents clockwise. Mesh 1 has a ${show(v[0]!)} V source and R1 = ${own[0]} Ω in its own branch; mesh 2 has a ${show(v[1]!)} V source and R2 = ${own[1]} Ω.`,
        `They share S1 = ${shared[0]} Ω. A positive source drives current clockwise round its own mesh.`,
      ],
      ask: ask === 'i1' ? 'Mesh current I1 (A)' : ask === 'i2' ? 'Mesh current I2 (A)' : 'Current down through the shared resistor, I1 − I2 (A)',
      kind: 'number',
      value,
      tolerance: Math.max(0.006, Math.abs(value) * 0.005),
      answer: String(Math.round(value * 1000) / 1000),
      hint: 'KVL round each mesh: (R1 + S1)·I1 − S1·I2 = V1 and −S1·I1 + (R2 + S1)·I2 = V2. Solve the pair, for example by Cramer’s rule.',
      working: [...out.equations, `Δ = ${meshNum(out.det)}, Δ1 = ${meshNum(out.dets[0]!)}, Δ2 = ${meshNum(out.dets[1]!)}.`, out.answer],
    };
  },
  apriori(r) {
    const names = ['a', 'b', 'c', 'd', 'e'];
    const nt = int(r, 5, 7);
    const transactions = Array.from({ length: nt }, () => {
      const t = names.filter(() => r() < 0.55);
      return t.length >= 2 ? t : [names[int(r, 0, 2)]!, names[int(r, 3, 4)]!].sort();
    });
    const minSupport = int(r, 2, 3);
    const out = solveApriori({ transactions, minSupport, minConfidence: 60 });
    const pairs = out.rules.filter((x) => x.from.length === 1 && x.to.length === 1);
    const ask = pairs.length ? pick(r, ['count', 'conf', 'lift'] as const) : 'count';
    const lines = [`Transactions (minimum support count ${minSupport}):`, ...transactions.map((t, i) => `T${i + 1}: ${t.join(', ')}`)];
    if (ask === 'count')
      return {
        prompt: lines,
        ask: 'How many frequent itemsets are there (of any size)?',
        kind: 'number',
        value: out.frequent.length,
        tolerance: 0,
        answer: String(out.frequent.length),
        hint: 'Count each item; keep those in at least the minimum number of transactions. Join the frequent sets into larger candidates, drop any with an infrequent subset, count the rest, and repeat.',
        working: out.levels.map((l) => `Size ${l.k}: ${l.frequent.length ? l.frequent.map(aprioriSet).join(', ') : 'none'}.`),
      };
    const rule = pick(r, pairs);
    const value = ask === 'conf' ? rule.confidence * 100 : rule.lift;
    const sx = out.frequent.find((f) => f.items.join() === rule.from.join())!.count;
    const sy = out.frequent.find((f) => f.items.join() === rule.to.join())!.count;
    return {
      prompt: [...lines, `Rule: ${aprioriSet(rule.from)} → ${aprioriSet(rule.to)}.`],
      ask: ask === 'conf' ? 'Confidence of the rule (%)' : 'Lift of the rule',
      kind: 'number',
      value,
      tolerance: ask === 'conf' ? 0.1 : 0.005,
      answer: String(Math.round(value * 1000) / 1000),
      hint: ask === 'conf' ? 'Confidence = support count of X ∪ Y ÷ support count of X, as a percentage.' : 'Lift = confidence ÷ (support count of Y ÷ number of transactions). Above 1 means X and Y occur together more than by chance.',
      working: [`Support count of ${aprioriSet([...rule.from, ...rule.to].sort())} = ${rule.supportCount}, of ${aprioriSet(rule.from)} = ${sx}, of ${aprioriSet(rule.to)} = ${sy}.`, `Confidence = ${rule.supportCount}/${sx} = ${sig4(rule.confidence * 100)} %; lift = ${sig4(rule.confidence)} ÷ (${sy}/${nt}) = ${sig4(rule.lift)}.`],
    };
  },
  rtt(r) {
    const est = int(r, 8, 12) * 10;
    const dev = int(r, 2, 8);
    const samples = Array.from({ length: int(r, 2, 3) }, () => int(r, 7, 15) * 10);
    const order = pick(r, ['rfc', 'textbook'] as const);
    const out = solveRtt({ entries: samples, alpha: 0.125, beta: 0.25, k: 4, order, start: { est, dev } });
    const ask = pick(r, ['timeout', 'timeout', 'est'] as const);
    const value = ask === 'timeout' ? out.timeout! : out.est!;
    return {
      prompt: [
        `TCP starts with EstimatedRTT = ${est} ms and DevRTT = ${dev} ms; α = 0.125, β = 0.25, Timeout = EstimatedRTT + 4·DevRTT.`,
        order === 'rfc' ? 'Update DevRTT first, using the old EstimatedRTT (RFC 6298).' : 'Update EstimatedRTT first, then DevRTT with the new EstimatedRTT.',
        `The next SampleRTTs are ${samples.join(', ')} ms.`,
      ],
      ask: ask === 'timeout' ? 'Timeout after the last sample (ms)' : 'EstimatedRTT after the last sample (ms)',
      kind: 'number',
      value,
      tolerance: 0.01,
      answer: String(Math.round(value * 10000) / 10000),
      hint: 'EstimatedRTT = 0.875·EstimatedRTT + 0.125·SampleRTT; DevRTT = 0.75·DevRTT + 0.25·|SampleRTT − EstimatedRTT|; repeat for each sample.',
      working: out.rows.map((x) => `Sample ${x.sample}: EstimatedRTT ${sig4(x.est!)}, DevRTT ${sig4(x.dev!)}, timeout ${sig4(x.timeout!)}.`),
    };
  },
  bpred(r) {
    const kind = pick(r, ['2bit', '2bit', '1bit'] as const);
    const loop = r() < 0.6;
    const outcomes = loop
      ? Array.from({ length: int(r, 2, 3) }, () => [...Array(int(r, 2, 4)).fill(true), false]).flat()
      : Array.from({ length: int(r, 7, 10) }, () => r() < 0.65);
    const start = kind === '2bit' ? int(r, 0, 3) : int(r, 0, 1);
    const out = solveBranchPred({ kind, start, outcomes, penalty: 3 });
    const seq = outcomes.map((t) => (t ? 'T' : 'N')).join(' ');
    const startText = kind === '2bit' ? `The 2-bit saturating counter starts at ${out.rows[0]!.before} (predict taken in 10 and 11).` : `The 1-bit predictor starts predicting ${start ? 'taken' : 'not taken'}.`;
    return {
      prompt: [`A branch has the outcomes ${seq} (T taken, N not taken).`, startText],
      ask: 'How many mispredictions?',
      kind: 'number',
      value: out.misses,
      tolerance: 0,
      answer: String(out.misses),
      hint: kind === '2bit' ? 'Predict from the counter, then count up on taken and down on not taken, stopping at 00 and 11. Count the wrong guesses.' : 'Predict the last outcome; every change of direction is a misprediction, plus the first branch if it differs from the start.',
      working: [`${BP_NAMES[kind]}: ${out.rows.map((x) => `${x.before}→${x.correct ? '✓' : '✗'}`).join(' ')}`, `${out.misses} mispredictions, ${out.hits} correct.`],
    };
  },
  spc(r) {
    const n = int(r, 3, 5);
    const base = int(r, 20, 60);
    const groups = Array.from({ length: 4 }, () => Array.from({ length: n }, () => base + int(r, -3, 3)));
    if (groups.every((g) => Math.max(...g) === Math.min(...g))) groups[0]![0] = groups[0]![0]! + 2;
    const out = solveControlChart({ groups });
    const k = SPC_CONSTANTS[n]!;
    const ask = pick(r, ['xucl', 'xlcl', 'rucl'] as const);
    const value = ask === 'xucl' ? out.xUcl : ask === 'xlcl' ? out.xLcl : out.rUcl;
    return {
      prompt: [`Four subgroups of ${n} measurements:`, ...groups.map((g, i) => `Subgroup ${i + 1}: ${g.join(', ')}`), `For n = ${n}: A2 = ${k.a2}, D3 = ${k.d3}, D4 = ${k.d4}.`],
      ask: ask === 'xucl' ? 'Upper control limit of the X̄ chart' : ask === 'xlcl' ? 'Lower control limit of the X̄ chart' : 'Upper control limit of the R chart',
      kind: 'number',
      value,
      tolerance: 0.01,
      answer: String(Math.round(value * 10000) / 10000),
      hint: ask === 'rucl' ? 'Find the range of each subgroup, average them to get R̄, then UCL = D4·R̄.' : 'Average each subgroup, then average the means to get X̿; average the ranges to get R̄. The limits are X̿ ± A2·R̄.',
      working: [`Means: ${out.groups.map((g) => sig4(g.mean)).join(', ')}; ranges: ${out.groups.map((g) => sig4(g.range)).join(', ')}.`, `X̿ = ${sig4(out.xbarbar)}, R̄ = ${sig4(out.rbar)}.`, `X̄ limits ${sig4(out.xLcl)} to ${sig4(out.xUcl)}; R limits ${sig4(out.rLcl)} to ${sig4(out.rUcl)}.`],
    };
  },
  power(r) {
    let m: number[][] = [];
    let out: ReturnType<typeof solvePowerMethod> | null = null;
    for (let tries = 0; tries < 20 && !out; tries++) {
      m = [
        [int(r, 1, 6), int(r, 0, 4)],
        [int(r, 0, 4), int(r, 1, 6)],
      ];
      const o = solvePowerMethod({ m, start: [1, 1], tol: 1e-9, maxIter: 2 });
      if (o.rows.length === 2) out = o;
    }
    out ??= solvePowerMethod({ m: [[2, 1], [1, 3]], start: [1, 1], tol: 1e-9, maxIter: 2 });
    const k = pick(r, [1, 2] as const);
    const row = out.rows[k - 1]!;
    return {
      prompt: [`A = [${out.input.m.map((x) => x.join(' ')).join('; ')}], starting vector x0 = (1, 1).`, 'Each iteration: y = A·x, λ = the component of y largest in size, x = y / λ.'],
      ask: `Estimate of λ after iteration ${k}`,
      kind: 'number',
      value: row.lambda,
      tolerance: 0.01,
      answer: String(Math.round(row.lambda * 10000) / 10000),
      hint: 'Multiply A by the current vector, take its largest component as λ, divide the vector by it and repeat.',
      working: out.rows.slice(0, k).map((x) => `Iteration ${x.k}: y = ${powerVec(x.y)}, λ = ${sig4(x.lambda)}, x = ${powerVec(x.x)}.`),
    };
  },
  risk(r) {
    const names = ['Staff turnover', 'Late delivery of hardware', 'Unclear requirements', 'Reuse shortfall', 'Server outage', 'Key library abandoned'];
    const n = int(r, 3, 4);
    const chosen = names.slice(int(r, 0, names.length - n)).slice(0, n);
    const risks = chosen.map((name) => ({ name, prob: pick(r, [5, 10, 20, 25, 30, 40, 50, 60, 80] as const), cost: int(r, 2, 60) * 1000 }));
    const m = int(r, 0, n - 1);
    const withMit = { ...risks[m]!, probAfter: Math.floor(risks[m]!.prob / 2), mitigation: int(r, 1, 10) * 500 };
    risks[m] = withMit;
    const out = solveRisk({ risks, cutoff: 80 });
    const ask = pick(r, ['one', 'total', 'share', 'rrl'] as const);
    const focus = risks[int(r, 0, n - 1)]!;
    const row = out.rows.find((x) => x.name === (ask === 'rrl' ? withMit.name : focus.name))!;
    const raw = ask === 'one' ? row.exposure : ask === 'total' ? out.total : ask === 'share' ? out.rows[0]!.share * 100 : row.rrl!;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [
        'A project team lists its risks (probability, cost if it happens):',
        ...risks.map((x) => `${x.name}: ${x.prob}%, ${x.cost}`),
        `A mitigation step for "${withMit.name}" costs ${withMit.mitigation} and lowers its probability to ${withMit.probAfter}%.`,
      ],
      ask: ask === 'one' ? `Risk exposure of "${focus.name}"` : ask === 'total' ? 'Total risk exposure of all the risks' : ask === 'share' ? 'Share of the total exposure carried by the largest risk, in %' : `Risk reduction leverage of the mitigation step for "${withMit.name}"`,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.005),
      answer: ask === 'one' || ask === 'total' ? showRisk(raw) : String(value),
      hint: 'Risk exposure RE = probability × cost. Share = RE ÷ total RE. Risk reduction leverage = (RE before − RE after) ÷ cost of the mitigation step.',
      working: out.lines,
    };
  },
  qsize(r) {
    const nr = pick(r, [1000, 2000, 5000, 10000, 20000] as const);
    const va = pick(r, [10, 20, 50, 100, 250, 500] as const);
    const vb = pick(r, [2, 4, 5, 10] as const);
    const ns = pick(r, [500, 1000, 2000, 5000] as const);
    const vas = pick(r, [10, 50, 100, 500] as const);
    const max = pick(r, [100, 200, 500, 1000] as const);
    const c = int(r, 1, 9) * (max / 10);
    const out = solveQsize({ nr, va, min: 0, max, c, vb, ns, vas });
    const ask = pick(r, ['eq', 'le', 'and', 'or', 'join'] as const);
    const e = out.estimates.find((x) => x.key === ask)!;
    const value = Number(e.size.toPrecision(4));
    return {
      prompt: [
        `Relation r has n_r = ${nr} tuples; attribute A has V(A, r) = ${va} distinct values from 0 to ${max}, and attribute B has V(B, r) = ${vb}.`,
        `Relation s has n_s = ${ns} tuples with V(A, s) = ${vas}. Assume values are spread evenly and conditions are independent.`,
      ],
      ask: ask === 'eq' ? `Estimated tuples in σ A = ${c} (r)` : ask === 'le' ? `Estimated tuples in σ A ≤ ${c} (r)` : ask === 'and' ? `Estimated tuples in σ A = ${c} ∧ B = b (r)` : ask === 'or' ? `Estimated tuples in σ A = ${c} ∨ B = b (r)` : 'Estimated tuples in r ⋈ s on A',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.005),
      answer: showQsize(e.size),
      hint: 'σ A = c ≈ n_r ÷ V(A, r); σ A ≤ c ≈ n_r · (c − min) ÷ (max − min); and: multiply selectivities; or: n_r · (1 − (1 − s1)(1 − s2)); join ≈ n_r · n_s ÷ max(V(A, r), V(A, s)).',
      working: [e.working],
    };
  },
  dfaprod(r) {
    const pool = [
      { name: 'an even number of a’s', start: 'E', accept: ['E'], moves: [['E', 'a', 'O'], ['E', 'b', 'E'], ['O', 'a', 'E'], ['O', 'b', 'O']] },
      { name: 'ends in b', start: 'X', accept: ['Y'], moves: [['X', 'a', 'X'], ['X', 'b', 'Y'], ['Y', 'a', 'X'], ['Y', 'b', 'Y']] },
      { name: 'an odd number of b’s', start: 'P', accept: ['Q'], moves: [['P', 'a', 'P'], ['P', 'b', 'Q'], ['Q', 'a', 'Q'], ['Q', 'b', 'P']] },
      { name: 'starts with a', start: 'S', accept: ['T'], moves: [['S', 'a', 'T'], ['S', 'b', 'D'], ['T', 'a', 'T'], ['T', 'b', 'T'], ['D', 'a', 'D'], ['D', 'b', 'D']] },
      { name: 'contains ab', start: 'p0', accept: ['p2'], moves: [['p0', 'a', 'p1'], ['p0', 'b', 'p0'], ['p1', 'a', 'p1'], ['p1', 'b', 'p2'], ['p2', 'a', 'p2'], ['p2', 'b', 'p2']] },
    ] as const;
    const i = int(r, 0, pool.length - 1);
    const j = (i + int(r, 1, pool.length - 1)) % pool.length;
    const text = (m: (typeof pool)[number]) => [`start: ${m.start}`, `accept: ${m.accept.join(' ')}`, ...m.moves.map(([f, x, t]) => `${f} ${x} -> ${t}`)].join('\n');
    const op = pick<ProductOp>(r, ['and', 'or', 'minus', 'xor']);
    const out = solveProduct(parseProduct(text(pool[i]!), text(pool[j]!), op, '').values!);
    const label = PRODUCT_OPS.find((o) => o.id === op)!.label;
    const ask = out.shortest && out.shortest.length > 0 ? pick(r, ['pairs', 'accepting', 'shortest'] as const) : pick(r, ['pairs', 'accepting'] as const);
    const value = ask === 'pairs' ? out.states.length : ask === 'accepting' ? out.states.filter((s) => s.accept).length : out.shortest!.length;
    const show = (m: (typeof pool)[number]) => `start ${m.start}, accept ${m.accept.join(', ')}; ${m.moves.map(([f, x, t]) => `δ(${f}, ${x}) = ${t}`).join(', ')}`;
    return {
      prompt: [`DFA A accepts strings over {a, b} with ${pool[i]!.name}: ${show(pool[i]!)}.`, `DFA B accepts strings with ${pool[j]!.name}: ${show(pool[j]!)}.`, `Build the product automaton for ${label} from the start pair (${pool[i]!.start}, ${pool[j]!.start}).`],
      ask: ask === 'pairs' ? 'Number of reachable product states' : ask === 'accepting' ? `Number of reachable accepting states of ${label}` : `Length of the shortest string ${label} accepts`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Pair the states: (p, q) on symbol x goes to (δA(p, x), δB(q, x)). Search from the start pair; for ∩ both must accept, for ∪ either, for − only A, for ⊕ exactly one.',
      working: [...out.lines, `Reachable pairs: ${out.states.map((s) => `${s.name}${s.accept ? ' (accepting)' : ''}`).join(', ')}${out.shortest ? `; shortest accepted string ${showProductWord(out.shortest)}` : ''}.`],
    };
  },
  argcheck(r) {
    const shapes = [
      ['A -> B\nA', 'B'],
      ['A -> B\n~B', '~A'],
      ['A -> B\nB -> C', 'A -> C'],
      ['A | B\n~A', 'B'],
      ['A -> B\nB', 'A'],
      ['A -> B\n~A', '~B'],
      ['A | B\n~A | C', 'B | C'],
      ['A -> B\nC -> B', 'A | C -> B'],
      ['A & B -> C\nA', 'B -> C'],
      ['A | B\nA -> C', 'C'],
    ] as const;
    const [ps, c] = pick(r, shapes);
    const letters = pick(r, [['p', 'q', 'r'], ['q', 'r', 'p'], ['r', 'p', 'q'], ['p', 'r', 'q']] as const);
    const sub = (t: string) => t.replace(/[ABC]/g, (m) => letters['ABC'.indexOf(m)]!);
    const premises = sub(ps);
    const conclusion = sub(c);
    const out = solveArgument(parseArgument(premises, conclusion).values!);
    const ask = pick(r, ['critical', 'counter'] as const);
    const value = ask === 'critical' ? out.criticalCount : out.counterexamples.length;
    return {
      prompt: ['Premises:', ...premises.split('\n'), `Conclusion: ${conclusion}`],
      ask: ask === 'critical' ? 'Number of truth-table rows where every premise is true' : 'Number of truth-table rows that are counterexamples (every premise true, conclusion false)',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'List every row of the truth table over the letters. Critical rows make all premises true; the argument is valid when the conclusion is true in every one of them.',
      working: out.lines,
    };
  },
  deflect(r) {
    const kind = pick(r, ['simple', 'simple', 'fixed-left'] as const);
    const L = pick(r, [3, 4, 5, 6, 8] as const);
    const e = 200;
    const i = pick(r, [50, 80, 100, 150, 200] as const);
    const shape = pick(r, ['centre', 'udl', 'end', 'both'] as const);
    const P = int(r, 2, 12) * 5;
    const w = int(r, 2, 10);
    const loads = kind === 'simple' ? (shape === 'centre' || shape === 'end' ? `P ${P} at ${L / 2}` : shape === 'udl' ? `UDL ${w}` : `P ${P} at ${L / 2}\nUDL ${w}`) : shape === 'udl' ? `UDL ${w}` : shape === 'both' ? `P ${P} at ${L}\nUDL ${w}` : `P ${P} at ${L}`;
    const out = solveDeflection(parseDeflection(kind, String(L), '0', String(L), loads, String(e), String(i), String(kind === 'simple' ? L / 2 : L)).values!);
    const value = Number((out.maxDown!.value * 1000).toPrecision(4));
    return {
      prompt: [
        kind === 'simple' ? `A simply supported beam of span ${L} m carries:` : `A cantilever ${L} m long, fixed at x = 0, carries:`,
        ...loads.split('\n').map((l) => (l.startsWith('P') ? `a point load of ${l.split(' ')[1]} kN at x = ${l.split(' ')[3]} m` : `a uniform load of ${l.split(' ')[1]} kN/m over the whole length`)),
        `E = ${e} GPa and I = ${i} × 10⁶ mm⁴, so EI = ${e * i} kN·m².`,
      ],
      ask: 'Largest deflection in mm',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, value * 0.005),
      answer: showMm(out.maxDown!.value),
      hint: kind === 'simple' ? 'Simply supported: central point load PL³/(48EI), uniform load 5wL⁴/(384EI); both peak at mid-span, so add them.' : 'Cantilever: end load PL³/(3EI), uniform load wL⁴/(8EI); both peak at the free end, so add them.',
      working: out.lines,
    };
  },
  hmm(r) {
    const models = [
      { states: ['Hot', 'Cold'], symbols: ['1', '2', '3'], what: 'ice creams eaten' },
      { states: ['Healthy', 'Fever'], symbols: ['normal', 'cold', 'dizzy'], what: 'how the patient feels' },
      { states: ['Rainy', 'Sunny'], symbols: ['walk', 'shop', 'clean'], what: 'what a friend did' },
    ] as const;
    const m = pick(r, models);
    const p = (lo: number, hi: number) => int(r, lo, hi) / 10;
    const s0 = p(3, 7);
    const a = p(5, 8);
    const b = p(2, 5);
    const e1 = [p(1, 3), p(2, 4)];
    const e2 = [p(4, 6), p(2, 4)];
    const emit = [
      [e1[0]!, e1[1]!, Number((1 - e1[0]! - e1[1]!).toFixed(1))],
      [e2[0]!, e2[1]!, Number((1 - e2[0]! - e2[1]!).toFixed(1))],
    ];
    const input = {
      states: [...m.states],
      symbols: [...m.symbols],
      start: [s0, Number((1 - s0).toFixed(1))],
      trans: [
        [a, Number((1 - a).toFixed(1))],
        [b, Number((1 - b).toFixed(1))],
      ],
      emit,
      obs: Array.from({ length: 3 }, () => int(r, 0, 2)),
    };
    const out = solveHmm(input);
    const ask = pick(r, ['best', 'total', 'delta', 'count'] as const);
    const st = int(r, 0, 1);
    const raw = ask === 'best' ? out.best : ask === 'total' ? out.total : ask === 'delta' ? out.cells[1]![st]!.delta : out.path.filter((x) => x === st).length;
    const value = ask === 'count' ? raw : Number(raw.toPrecision(4));
    const [x, y] = input.states;
    return {
      prompt: [
        `A hidden Markov model has states ${x} and ${y}; we only see ${m.what}: ${m.symbols.join(', ')}.`,
        `Start: P(${x}) = ${input.start[0]}, P(${y}) = ${input.start[1]}. Transitions: ${x}→${x} ${a}, ${x}→${y} ${input.trans[0]![1]}, ${y}→${x} ${b}, ${y}→${y} ${input.trans[1]![1]}.`,
        `Emissions ${x}: ${m.symbols.map((s, k) => `${s} ${emit[0]![k]}`).join(', ')}. Emissions ${y}: ${m.symbols.map((s, k) => `${s} ${emit[1]![k]}`).join(', ')}.`,
        `Observed: ${input.obs.map((o) => m.symbols[o]).join(', ')}.`,
      ],
      ask: ask === 'best' ? 'Probability of the most likely state sequence (Viterbi)' : ask === 'total' ? 'Probability of the observations, P(O), by the forward algorithm' : ask === 'delta' ? `Viterbi value δ at t = 2 for ${input.states[st]}` : `Number of days in ${input.states[st]} on the most likely state sequence`,
      kind: 'number',
      value,
      tolerance: ask === 'count' ? 0 : Math.abs(value) * 0.005,
      answer: ask === 'count' ? String(value) : showHmm(raw),
      hint: 'δ₁(s) = π(s)·B(s, o₁); δₜ(s) = max over r of δₜ₋₁(r)·A(r, s), times B(s, oₜ). The forward algorithm is the same with a sum in place of the max.',
      working: out.lines,
    };
  },
  statemin(r) {
    const n = int(r, 5, 7);
    const names = 'abcdefg'.slice(0, n).split('');
    // Build a table with some equivalent states: copy rows of earlier states under new names.
    const rows: StateMinRow[] = names.map(() => ({ name: '', next: [int(r, 0, n - 1), int(r, 0, n - 1)], out: [String(int(r, 0, 1)), String(r() < 0.4 ? 1 : 0)] }));
    for (let i = 3; i < n; i++) {
      if (r() >= 0.6) continue;
      const j = i - int(r, 1, 3);
      rows[i] = { name: '', next: rows[j]!.next.slice(), out: rows[j]!.out.slice() };
    }
    rows.forEach((row, i) => (row.name = names[i]!));
    const out = solveStateMin({ rows });
    const ask = pick(r, ['states', 'states', 'rounds', 'pairs'] as const);
    const value = ask === 'states' ? out.blocks.length : ask === 'rounds' ? out.rounds.length : out.pairs.length;
    return {
      prompt: ['A Mealy circuit has this state table (next state / output for x = 0, then x = 1):', ...rows.map((x) => `${x.name}: ${x.next.map((j, k) => `${names[j]}/${x.out[k]}`).join(', ')}`)],
      ask: ask === 'states' ? 'Number of states after state reduction' : ask === 'rounds' ? 'Number of partitions P1, P2, … up to and including the first one that does not change' : 'Number of pairs of equivalent states',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'P1 groups states with equal outputs for every input. Split a block when its states go, for some input, into different blocks of the previous partition. Stop when nothing splits.',
      working: [...out.lines, `Equivalent pairs: ${out.pairs.length ? out.pairs.join(', ') : 'none'}.`],
    };
  },
  nozzle(r) {
    const p0 = pick(r, [400, 500, 700, 800, 1000, 1500] as const);
    const T0 = pick(r, [300, 400, 500, 600, 800] as const);
    const pb = pick(r, [100, 101.3, 120, 150] as const);
    const mdot = pick(r, [0.5, 1, 1.5, 2] as const);
    const kind = pick(r, ['cd', 'cd', 'convergent'] as const);
    const out = solveNozzle({ kind, gamma: 1.4, R: 287, p0, T0, pb, mdot, eta: 100 });
    const ask = kind === 'cd' ? pick(r, ['pstar', 'throat', 'exitV', 'exitM', 'exitA'] as const) : pick(r, ['pstar', 'throat', 'exitV'] as const);
    const raw = ask === 'pstar' ? out.criticalRatio * p0 : ask === 'throat' ? out.throat.A * 1e4 : ask === 'exitV' ? out.exit.V : ask === 'exitM' ? out.exit.M : out.exit.A * 1e4;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [
        `Air (γ = 1.4, R = 287 J/(kg·K)) flows from a reservoir at ${p0} kPa and ${T0} K through a ${kind === 'cd' ? 'convergent–divergent nozzle designed to expand it fully' : 'convergent nozzle'} into a space at ${pb} kPa.`,
        `The mass flow is ${mdot} kg/s. Take the flow as isentropic and neglect the inlet velocity.`,
      ],
      ask: ask === 'pstar' ? 'Critical (throat) pressure p* in kPa' : ask === 'throat' ? 'Throat area in cm²' : ask === 'exitV' ? 'Exit velocity in m/s' : ask === 'exitM' ? 'Exit Mach number' : 'Exit area in cm²',
      kind: 'number',
      value,
      tolerance: Math.abs(value) * 0.005,
      answer: String(value),
      hint: 'p*/p0 = (2/(γ+1))^(γ/(γ−1)) = 0.5283 for air. T = T0 (p/p0)^((γ−1)/γ), V = √(2 cp (T0 − T)), ρ = p/(RT), A = ṁ/(ρV). A convergent nozzle cannot expand below p*.',
      working: [...out.lines, ...out.notes],
    };
  },
  rw(r) {
    const shapes = [
      'R1+ R2+ W1+ R3+ R1- R2- R3- W1-',
      'R1+ W1+ R2+ R1- R3+ R2- R1+ R3- R1-',
      'W1+ R1+ W2+ W1- R2+ W2- R2- R1-',
      'R1+ W1+ R2+ W2+ R1- R3+ W1- R2- W2-',
      'W1+ R1+ R2+ W2+ R3+ W1- R1- R2- W2-',
      'R1+ R2+ W1+ R1- W2+ R3+ R2- W1- R3-',
    ] as const;
    // Swap the numbers of the processes so the same shape looks different.
    const perm = pick(r, [[1, 2, 3], [2, 1, 3], [3, 1, 2], [2, 3, 1]] as const);
    const text = pick(r, shapes).replace(/([RW])([123])/g, (_, k: string, d: string) => `${k}${perm[Number(d) - 1]}`);
    const steps: RwStep[] = text.split(' ').map((t) => ({ who: t.slice(0, 2), enter: t[2] === '+' }));
    const out = solveRw({ steps });
    const policy = pick(r, RW_POLICIES);
    const run = out.runs[policy.id];
    const writers = out.processes.filter((x) => x[0] === 'W');
    const who = pick(r, writers);
    const picked = pick(r, ['writer', 'total', 'end'] as const);
    // Waiting time is only well defined when everyone got in by the end.
    const ask = run.stillWaiting.length ? 'end' : picked;
    const value = ask === 'writer' ? run.waited[who]! : ask === 'total' ? Object.values(run.waited).reduce((a, x) => a + x, 0) : run.rows.at(-1)!.reading.length;
    return {
      prompt: [`Readers and writers share a file under the "${policy.label}" policy. Steps, one per tick (+ asks to come in, − leaves):`, text.replace(/-/g, '−'), 'A process that is let in at a step waited (that step − the step it asked).'],
      ask: ask === 'writer' ? `Steps ${who} spends waiting` : ask === 'total' ? 'Total steps of waiting, all processes together' : 'Readers reading after the last step',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: policy.id === 'readers' ? 'Readers first: a reader waits only while a writer writes; a writer needs everyone out.' : policy.id === 'writers' ? 'Writers first: once a writer waits, new readers wait too; when the room empties, a waiting writer goes first.' : 'Fair: nobody overtakes an earlier waiting process; waiting readers at the head of the queue go in together.',
      working: run.rows.map((x) => `Step ${x.step} (${x.token}): ${x.note}`),
    };
  },
  cayley(r) {
    const k = pick(r, [2, 2, 3] as const);
    let m: number[][] = [];
    let out = solveCayley({ m: [[1, 0], [0, 1]], n: 2 });
    // Small whole numbers with a non-zero determinant.
    for (let tries = 0; tries < 50; tries++) {
      m = Array.from({ length: k }, () => Array.from({ length: k }, () => int(r, -3, 4)));
      out = solveCayley({ m, n: k === 2 ? int(r, 3, 5) : 3 });
      if (out.det !== 0) break;
    }
    const n = out.input.n;
    const i = int(r, 0, k - 1);
    const j = int(r, 0, k - 1);
    const ask = pick(r, k === 2 ? (['coef', 'inv', 'pow'] as const) : (['coef', 'det', 'inv'] as const));
    const raw = ask === 'coef' ? out.poly[k - 1]! : ask === 'det' ? out.det : ask === 'inv' ? out.inverse![i]![j]! : out.power[i]![j]!;
    const value = Number(raw.toPrecision(6));
    return {
      prompt: [`A = ${showCayleyMatrix(m)} (rows separated by semicolons).`, 'Use the Cayley–Hamilton theorem: A satisfies its own characteristic equation.'],
      ask: ask === 'coef' ? `Coefficient of λ in the characteristic polynomial λ${k === 2 ? '²' : '³'} + … (with its sign)` : ask === 'det' ? 'det A, the constant term with its sign changed' : ask === 'inv' ? `Entry in row ${i + 1}, column ${j + 1} of A⁻¹ (a decimal is fine)` : `Entry in row ${i + 1}, column ${j + 1} of A^${n}`,
      kind: 'number',
      value,
      tolerance: Math.max(0.005, Math.abs(value) * 0.001),
      answer: showCayley(raw).replace('−', '-'),
      hint: k === 2 ? 'λ² − (trace)λ + det = 0, so A² − (trace)A + det·I = 0: A⁻¹ = ((trace)I − A) ÷ det, and Aⁿ reduces to pA + qI.' : 'λ³ − (trace)λ² + (sum of principal minors)λ − det = 0; multiply A³ − … − det·I = 0 by A⁻¹ to get A⁻¹.',
      working: [`Characteristic polynomial ${showCharPoly(out.poly)}.`, ...out.lines],
    };
  },
  mason(r) {
    // A chain R → x1 → x2 → x3 → C with whole-number gains, two or three feedback loops and
    // sometimes a feed-forward branch; Δ is kept away from zero.
    let out = solveMason(parseMason('R x1 1\nx1 C 1', 'R', 'C').values!);
    let text = '';
    for (let tries = 0; tries < 50; tries++) {
      const lines = ['R x1 1', `x1 x2 ${int(r, 1, 4)}`, `x2 x3 ${int(r, 1, 4)}`, `x3 C ${int(r, 1, 3)}`];
      const fb = [`x2 x1 -${pick(r, ['0.5', '1', '2'])}`, `x3 x2 -${pick(r, ['0.25', '0.5', '1'])}`, `C x3 -${pick(r, ['0.5', '1'])}`, `C x1 -${pick(r, ['0.1', '0.2', '0.5'])}`, 'x1 x1 -0.5'];
      const keep = fb.filter(() => r() < 0.6);
      for (const f of fb) if (keep.length < 2 && !keep.includes(f)) keep.push(f);
      if (r() < 0.4) keep.push(`x1 x3 ${int(r, 1, 3)}`);
      text = [...lines, ...keep].join('\n');
      out = solveMason(parseMason(text, 'R', 'C').values!);
      const d = out.delta.reduce((a, m) => a + m.coef, 0);
      if (Math.abs(d) > 0.2 && out.loops.length >= 2) break;
    }
    const ask = pick(r, ['delta', 'gain', 'loops'] as const);
    const d = out.delta.reduce((a, m) => a + m.coef, 0);
    const raw = ask === 'delta' ? d : ask === 'gain' ? out.value! : out.loops.length;
    const value = Number(raw.toPrecision(6));
    return {
      prompt: ['A signal flow graph has these branches (from, to, gain):', ...text.split('\n'), 'R is the input and C the output.'],
      ask: ask === 'delta' ? 'Δ, the graph determinant' : ask === 'gain' ? 'The overall gain C/R (a decimal is fine)' : 'How many individual loops are there?',
      kind: 'number',
      value,
      tolerance: ask === 'loops' ? 0 : Math.max(0.005, Math.abs(value) * 0.002),
      answer: showMasonNum(raw).replace('−', '-'),
      hint: 'Find every forward path and every loop; Δ = 1 − ΣL + Σ(products of non-touching pairs) − …; Δk keeps only the loops that do not touch path k; T = ΣPkΔk / Δ.',
      working: out.lines,
    };
  },
  dtable(r) {
    // Three conditions and two actions written as small formulas.
    const lit = () => `${r() < 0.5 ? '~' : ''}${pick(r, ['a', 'b', 'c'])}`;
    const f = () => (r() < 0.3 ? lit() : `${lit()} ${pick(r, ['&', '|'])} ${lit()}`);
    const cond = 'a: first condition\nb: second condition\nc: third condition';
    const acts = `X: ${f()}\nY: ${f()}`;
    const out = solveDecisionTable(parseDecisionTable(cond, acts).values!);
    const ask = pick(r, ['collapsed', 'gap', 'count'] as const);
    const value = ask === 'collapsed' ? out.collapsed.length : ask === 'gap' ? out.noAction.length : out.full.filter((x) => x.actions[0]).length;
    return {
      prompt: ['A decision table has three yes/no conditions a, b and c (8 rules) and two actions:', `X happens when ${out.input.actions[0]!.formula}`, `Y happens when ${out.input.actions[1]!.formula}`, '(~ is not, & is and, | is or.)'],
      ask: ask === 'collapsed' ? 'How many rules are left after merging rules with the same actions that differ in one condition (the fewest test cases)?' : ask === 'gap' ? 'In how many of the 8 rules does no action happen?' : 'In how many of the 8 rules does X happen?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'List all 8 combinations of a, b, c with T and F, mark X and Y in each, then merge two rules when their actions match and they differ in exactly one condition (that condition becomes −).',
      working: [...out.full.map((x, i) => `R${i + 1}: ${showDecTableRule(x, out.input)}`), ...out.merges, `Collapsed: ${out.collapsed.map((x) => showDecTableRule(x, out.input)).join('; ')}`],
    };
  },
  http(r) {
    const rtt = pick(r, [10, 20, 30, 40, 50, 80, 100, 150] as const);
    const objects = int(r, 2, 12);
    const parallel = pick(r, [2, 3, 4, 5, 6] as const);
    const trans = r() < 0.5 ? 0 : pick(r, [2, 5, 10] as const);
    const dns = r() < 0.5 ? 0 : pick(r, [20, 40, 60, 90] as const);
    const out = solveHttpTime({ rtt, objects, trans, parallel, dns });
    const m = out.methods[int(r, 0, 3)]!;
    return {
      prompt: [
        `A web page is a base HTML file with ${objects} small embedded objects on the same server. The RTT is ${rtt} ms.`,
        trans > 0 ? `Sending one object (or the base file) takes ${trans} ms; objects sent at the same time share the link.` : 'Transmission times are negligible.',
        dns > 0 ? `Looking up the server's address in DNS takes ${dns} ms in total before anything else.` : 'The server address is already cached (no DNS time).',
        `With parallel connections, the browser may open ${parallel} at a time.`,
      ],
      ask: `Time in ms until the whole page has arrived with ${m.name.charAt(0).toLowerCase()}${m.name.slice(1)} HTTP`,
      kind: 'number',
      value: m.total,
      tolerance: 0.5,
      answer: String(m.total),
      hint: 'Every new TCP connection costs 2 RTT (handshake, then request and first byte) plus the transmission; persistent HTTP pays the handshake once, and pipelining sends all the requests in a single RTT.',
      working: out.lines,
    };
  },
  moredist(r) {
    const kind = pick(r, ['geometric', 'hypergeometric', 'exponential'] as const);
    const base = { kind, p: 0, N: 0, K: 0, n: 0, lambda: 0, query: 'le' as const, a: 0, b: 0 };
    let input: Parameters<typeof solveMoreDist>[0];
    let prompt: string[];
    if (kind === 'geometric') {
      const p = pick(r, [0.1, 0.2, 0.25, 0.3, 0.4, 0.5] as const);
      input = { ...base, p, query: pick(r, ['eq', 'le', 'ge'] as const), a: int(r, 2, 6) };
      prompt = [`Each attempt succeeds with probability ${p}, independently. X is the attempt on which the first success happens.`];
    } else if (kind === 'hypergeometric') {
      const N = int(r, 10, 25);
      const K = int(r, 2, Math.min(8, N - 2));
      const n = int(r, 2, 5);
      input = { ...base, N, K, n, query: pick(r, ['eq', 'le', 'ge'] as const), a: int(r, 0, Math.min(2, K)) };
      prompt = [`A box holds ${N} items, ${K} of them defective. ${n} are drawn without replacement. X is the number of defective items drawn.`];
    } else {
      const lambda = pick(r, [0.2, 0.25, 0.5, 1, 2] as const);
      input = { ...base, lambda, query: pick(r, ['le', 'ge'] as const), a: int(r, 1, 6) };
      prompt = [`The time X (in hours) until a component fails is exponential with rate λ = ${lambda} per hour.`];
    }
    const out = solveMoreDist(input);
    const value = Number(out.prob.toPrecision(6));
    return {
      prompt,
      ask: `${out.event}, as a decimal`,
      kind: 'number',
      value,
      tolerance: Math.max(0.0005, value * 0.002),
      answer: showMoreDistP(out.prob).replace('−', '-'),
      hint: kind === 'geometric' ? 'P(X = k) = (1 − p)^(k − 1)p, P(X ≤ k) = 1 − (1 − p)^k and P(X ≥ k) = (1 − p)^(k − 1).' : kind === 'hypergeometric' ? 'P(X = k) = C(K, k) × C(N − K, n − k) ÷ C(N, n); add the terms you need.' : 'P(X ≤ x) = 1 − e^(−λx) and P(X ≥ x) = e^(−λx).',
      working: out.lines,
    };
  },
  dcmachine(r) {
    const motor = r() < 0.5;
    const winding = pick(r, ['lap', 'wave'] as const);
    const poles = pick(r, [2, 4, 6] as const);
    const z = pick(r, [300, 400, 480, 500, 600, 720] as const);
    const flux = pick(r, [0.015, 0.02, 0.025, 0.03] as const);
    const ra = pick(r, [0.1, 0.2, 0.25, 0.4, 0.5] as const);
    const ia = int(r, 2, 12) * 5;
    const volts = pick(r, [200, 220, 230, 250] as const);
    const rpm = int(r, 6, 15) * 100;
    const out = solveDcMachine({ mode: motor ? 'motor' : 'generator', winding, poles, z, flux, ra, ia, rpm: motor ? 0 : rpm, volts: motor ? volts : 0 });
    const askTorque = r() < 0.3;
    const v = askTorque ? out.torque : motor ? out.speed : out.terminal;
    const machine = `A ${poles}-pole, ${winding}-wound DC ${motor ? 'motor' : 'generator'} has ${z} armature conductors, ${flux} Wb per pole and armature resistance ${ra} Ω.`;
    return {
      prompt: [machine, motor ? `It takes an armature current of ${ia} A from a ${volts} V supply.` : `It runs at ${rpm} rpm and delivers an armature current of ${ia} A.`, 'Neglect brush drop and armature reaction.'],
      ask: askTorque ? 'Electromagnetic torque, in N·m' : motor ? 'Speed, in rpm' : 'Terminal voltage, in V',
      kind: 'number',
      value: v,
      tolerance: Math.max(0.05, Math.abs(v) * 0.005),
      answer: String(Number(v.toFixed(2))),
      hint: askTorque
        ? `T = P·φ·Z·Ia / (2π·A), with A = ${winding === 'lap' ? 'P for a lap winding' : '2 for a wave winding'}.`
        : motor
          ? `Back EMF Eb = V − Ia·Ra, then N = 60·A·Eb / (P·φ·Z), with A = ${winding === 'lap' ? 'P (lap)' : '2 (wave)'}.`
          : `E = P·φ·Z·N / (60·A), with A = ${winding === 'lap' ? 'P (lap)' : '2 (wave)'}; then V = E − Ia·Ra.`,
      working: [`A = ${out.paths}, Ia·Ra = ${ia} × ${ra} = ${Number(out.drop.toFixed(4))} V.`, out.answer],
    };
  },
  incexc(r) {
    const k = pick(r, [2, 3, 3] as const);
    const pool = [2, 3, 4, 5, 6, 7, 9, 10, 11];
    const ds: number[] = [];
    while (ds.length < k) {
      const d = pick(r, pool);
      if (!ds.includes(d)) ds.push(d);
    }
    ds.sort((a, b) => a - b);
    const n = pick(r, [100, 120, 200, 250, 300, 500, 600, 1000] as const);
    const out = solveIncExc({ n, divisors: ds });
    const kind = pick(r, ['union', 'none', 'exactly'] as const);
    const list = ds.slice(0, -1).join(', ') + ' or ' + ds[k - 1];
    const value = kind === 'union' ? out.union : kind === 'none' ? out.none : out.exactly[1]!;
    return {
      prompt: [`Consider the whole numbers 1, 2, …, ${n}.`, kind === 'union' ? `How many are divisible by at least one of ${list}?` : kind === 'none' ? `How many are divisible by none of ${list}?` : `How many are divisible by exactly one of ${list}?`],
      ask: kind === 'union' ? 'Count divisible by at least one' : kind === 'none' ? 'Count divisible by none' : 'Count divisible by exactly one',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        kind === 'exactly'
          ? 'Exactly one = S1 − 2·S2 + 3·S3, where Sj adds ⌊N / lcm⌋ over every group of j divisors.'
          : 'Add ⌊N / d⌋ for each divisor, subtract ⌊N / lcm⌋ for each pair, add back each triple. Use the lcm, not the product.',
      working: [out.terms.map((t) => (Number.isFinite(t.lcm) ? `⌊${n}/${t.lcm}⌋ = ${t.count}` : `an lcm above ${n} gives 0`)).join(', ') + '.', `S = ${out.sums.join(', ')}.`, out.answer],
    };
  },
  regalloc(r) {
    const n = int(r, 5, 6);
    const nodes = ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, n);
    const edges: [number, number][] = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (r() < 0.5) edges.push([i, j]);
    if (!edges.length) edges.push([0, 1]);
    const k = pick(r, [2, 3, 3] as const);
    const out = solveRegAlloc({ nodes, edges, k });
    const kind = pick(r, ['chromatic', 'simplify'] as const);
    const list = edges.map(([a, b]) => `${nodes[a]}-${nodes[b]}`).join(', ');
    const value = kind === 'chromatic' ? out.chromatic : out.simplifiedFirst;
    return {
      prompt: [`An interference graph has variables ${nodes.join(', ')} and edges ${list}.`, kind === 'chromatic' ? 'What is the fewest registers that hold every variable with no spill?' : `With K = ${k} registers, how many variables does the simplify step remove (each with fewer than K neighbours left) before it gets stuck or the graph is empty?`],
      ask: kind === 'chromatic' ? 'Fewest registers' : 'Variables removed by simplify',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        kind === 'chromatic'
          ? 'Find the smallest number of colours so that no edge joins two variables of the same colour. A triangle needs 3; a clique of m variables needs m.'
          : 'Keep removing any variable with fewer than K neighbours still in the graph. The order does not change how many go before only variables with K or more neighbours are left.',
      working: [`Degrees: ${nodes.map((v, i) => `${v} ${out.degree[i]}`).join(', ')}.`, kind === 'chromatic' ? `The fewest colours is ${out.chromatic}.` : `${out.simplifiedFirst} of ${n} variables are removed by simplify alone.`, out.answer],
    };
  },
  groupby(r) {
    const n = int(r, 6, 8);
    const depts = ['CSE', 'ECE', 'ME'];
    const rows: (string | number | null)[][] = Array.from({ length: n }, (_, i) => [depts[i < 3 ? i : int(r, 0, 2)]!, 5 * int(r, 4, 18)]);
    const fn = pick(r, ['SUM', 'AVG', 'COUNT', 'MAX'] as const);
    const out0 = solveGroupBy({ columns: ['dept', 'marks'], rows, group: 0, fn, agg: fn === 'COUNT' ? -1 : 1, having: null });
    const kind = pick(r, ['value', 'groups'] as const);
    const target = pick(r, out0.groups);
    const vals = out0.groups.map((g) => g.value!).sort((a, b) => a - b);
    const cut = vals[1]!;
    const out = solveGroupBy({ ...out0.input, having: { op: '>=', value: cut } });
    const agg = fn === 'COUNT' ? 'COUNT(*)' : `${fn}(marks)`;
    const value = kind === 'value' ? target.value! : out.kept;
    return {
      prompt: [`Table t(dept, marks) has rows ${rows.map((x) => `(${x[0]}, ${x[1]})`).join(', ')}.`, kind === 'value' ? `What does SELECT dept, ${agg} FROM t GROUP BY dept give for ${String(target.key)}?` : `How many rows does SELECT dept, ${agg} FROM t GROUP BY dept HAVING ${agg} >= ${fmtGroupBy(cut)} return?`],
      ask: kind === 'value' ? `${agg} for ${String(target.key)}` : 'Rows returned',
      kind: 'number',
      value,
      tolerance: kind === 'value' && fn === 'AVG' ? 0.01 : 0,
      answer: kind === 'value' ? fmtGroupBy(value) : String(value),
      hint: 'Put the rows with the same dept together, work out the aggregate for each group, then keep only the groups whose aggregate passes HAVING.',
      working: [out.groups.map((g) => `${String(g.key)}: ${g.rows.length} row${g.rows.length === 1 ? '' : 's'}, ${agg} = ${fmtGroupBy(g.value)}`).join('; ') + '.', kind === 'value' ? out0.answer : out.answer],
    };
  },
  memlayout(r) {
    const n = int(r, 3, 4);
    const types = ['char', 'short', 'int', 'double', 'char*', 'float'];
    const decl = Array.from({ length: n }, (_, i) => `${pick(r, types)} ${String.fromCharCode(97 + i)}${r() < 0.2 ? `[${int(r, 2, 5)}]` : ''}`).join('; ');
    const out = solveMemLayout(parseMemLayout(decl, '0x1', '0').values!);
    const kind = pick(r, ['size', 'padding', 'offset', 'best'] as const);
    const last = out.input.fields[n - 1]!;
    const value = kind === 'size' ? out.size : kind === 'padding' ? out.padding : kind === 'offset' ? out.placed[n - 1]!.offset : out.bestSize;
    return {
      prompt: [`On a 64-bit machine (char 1, short 2, int and float 4, double and pointers 8 bytes, each aligned to its size):`, `struct s { ${decl}; };`, kind === 'size' ? 'What is sizeof(struct s)?' : kind === 'padding' ? 'How many bytes of padding does the struct contain, including any at the end?' : kind === 'offset' ? `At what byte offset does ${last.name} start?` : 'What is the smallest size the struct can have if its fields are reordered?'],
      ask: kind === 'size' ? 'sizeof(struct s) in bytes' : kind === 'padding' ? 'Padding bytes' : kind === 'offset' ? `Offset of ${last.name}` : 'Smallest size in bytes',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Place each field at the next multiple of its alignment, then round the total up to a multiple of the largest alignment. Largest-first ordering gives the smallest size.',
      working: [out.placed.map((p) => `${out.input.fields[p.field]!.name} at ${p.offset}${p.padBefore ? ` after ${p.padBefore} padding` : ''}`).join(', ') + `, then ${out.tail} at the end.`, out.answer.split('; ')[0] + '.'],
    };
  },
  cnn(r) {
    const kind = pick(r, ['size', 'params', 'cell'] as const);
    if (kind === 'size') {
      const n = pick(r, [28, 32, 64, 224, 227] as const);
      const k = pick(r, [3, 5, 7, 11] as const);
      const s = pick(r, [1, 2, 4] as const);
      const p = pick(r, [0, 1, 2, 3] as const);
      const value = Math.floor((n + 2 * p - k) / s) + 1;
      return {
        prompt: [`A ${n} × ${n} input goes through a convolution with a ${k} × ${k} kernel, stride ${s} and zero padding ${p}.`, 'How many rows does the output feature map have?'],
        ask: 'Output size (rows)',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: 'Output size = ⌊(n + 2p − k) / s⌋ + 1.',
        working: [`⌊(${n} + ${2 * p} − ${k}) / ${s}⌋ + 1 = ${value}.`],
      };
    }
    if (kind === 'params') {
      const k = pick(r, [1, 3, 5] as const);
      const c = pick(r, [1, 3, 16, 32, 64] as const);
      const f = pick(r, [8, 16, 32, 64, 128] as const);
      const value = (k * k * c + 1) * f;
      return {
        prompt: [`A convolution layer has ${f} filters of size ${k} × ${k} over an input with ${c} channel${c === 1 ? '' : 's'}, each filter with one bias.`, 'How many trainable parameters does the layer have?'],
        ask: 'Trainable parameters',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: 'Each filter has k × k weights for every input channel, plus one bias: (k·k·C + 1) × F.',
        working: [`(${k}·${k}·${c} + 1) × ${f} = ${value}.`],
      };
    }
    const input = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => int(r, 0, 5)));
    const kernel = Array.from({ length: 2 }, () => Array.from({ length: 2 }, () => int(r, -1, 2)));
    const out = solveCnn({ input, kernel, stride: 1, pad: 0, relu: false, pool: 'none', channels: 1, filters: 1 });
    const row = int(r, 0, 2);
    const col = int(r, 0, 2);
    const cell = out.cells.find((x) => x.row === row && x.col === col)!;
    return {
      prompt: [`Input (4 × 4): ${input.map((x) => x.join(' ')).join(' / ')}.`, `Kernel (2 × 2): ${kernel.map((x) => x.join(' ')).join(' / ')}; stride 1, no padding, no flipping.`, `What is the output at row ${row + 1}, column ${col + 1}?`],
      ask: `Output at (${row + 1}, ${col + 1})`,
      kind: 'number',
      value: cell.sum,
      tolerance: 0,
      answer: String(cell.sum),
      hint: 'Place the kernel over the 2 × 2 window starting at that row and column, multiply matching cells and add.',
      working: [`${cell.products.join(' + ')} = ${cell.sum}.`],
    };
  },
  diskacc(r) {
    const surfaces = pick(r, [2, 4, 8, 16] as const);
    const tracks = pick(r, [256, 512, 1024, 2048] as const);
    const sectors = pick(r, [32, 64, 128, 256] as const);
    const bytes = pick(r, [512, 1024] as const);
    const rpm = pick(r, [3600, 5400, 6000, 7200, 10000, 15000] as const);
    const seek = pick(r, [4, 5, 8, 10, 12] as const);
    const blockSectors = pick(r, [1, 2, 4, 8] as const);
    const out = solveDiskAccess({ surfaces, tracks, sectors, bytes, rpm, seek, overhead: 0, blockSectors, blocks: 1 });
    const kind = pick(r, ['capacity', 'latency', 'access', 'rate'] as const);
    const value = kind === 'capacity' ? out.capacity / 2 ** 20 : kind === 'latency' ? out.latency : kind === 'access' ? out.access : out.rate / 1000;
    return {
      prompt: [`A disk has ${surfaces} surfaces, ${tracks} tracks per surface, ${sectors} sectors per track and ${bytes} bytes per sector. It spins at ${rpm} rpm and its average seek time is ${seek} ms.`, kind === 'capacity' ? 'What is its capacity in MiB (1 MiB = 2²⁰ bytes)?' : kind === 'latency' ? 'What is the average rotational latency in ms?' : kind === 'access' ? `What is the average time in ms to read one block of ${blockSectors} sector${blockSectors === 1 ? '' : 's'} at a random place (no controller overhead)?` : 'What is the data transfer rate in kB per second (1 kB = 1000 bytes)?'],
      ask: kind === 'capacity' ? 'Capacity (MiB)' : kind === 'latency' ? 'Rotational latency (ms)' : kind === 'access' ? 'Access time (ms)' : 'Transfer rate (kB/s)',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.005),
      answer: fmtDiskAcc(value),
      hint:
        kind === 'capacity'
          ? 'Multiply surfaces × tracks × sectors × bytes per sector, then divide by 2²⁰.'
          : kind === 'latency'
            ? 'One rotation takes 60 000 / rpm ms; on average the sector is half a rotation away.'
            : kind === 'access'
              ? 'Seek + half a rotation + the fraction of a rotation the block takes to pass under the head.'
              : 'A whole track passes under the head every rotation: sectors × bytes × rpm / 60 bytes per second.',
      working: [`Rotation ${fmtDiskAcc(out.rotation)} ms, latency ${fmtDiskAcc(out.latency)} ms, transfer ${fmtDiskAcc(out.transfer)} ms.`, out.answer],
    };
  },
  logicfam(r) {
    const vcc = 5;
    const vol = pick(r, [0.2, 0.3, 0.4, 0.5] as const);
    const voh = pick(r, [2.4, 2.7, 3.4, 3.84, 4.4] as const);
    const vil = pick(r, [0.8, 1, 1.5] as const);
    const vih = pick(r, [2, 2.4, 3.15, 3.5] as const);
    const iih = pick(r, [0.02, 0.04, 0.05] as const);
    const iil = pick(r, [0.2, 0.4, 1.6] as const);
    const ioh = pick(r, [0.4, 0.8, 1, 2] as const);
    const iol = pick(r, [4, 8, 16] as const);
    const icch = pick(r, [0.2, 0.5, 1] as const);
    const iccl = pick(r, [0.6, 1, 3] as const);
    const tplh = int(r, 5, 15);
    const tphl = int(r, 5, 15);
    const out = solveLogicFam({ voh, vol, ioh, iol, vih, vil, iih, iil, vcc, icch, iccl, tplh, tphl });
    const kind = pick(r, ['nmh', 'nml', 'fan', 'pdp'] as const);
    const value = kind === 'nmh' ? out.nmh : kind === 'nml' ? out.nml : kind === 'fan' ? out.fanOut : out.pdp;
    const prompt =
      kind === 'fan'
        ? [`A gate's output can source IOH = ${ioh} mA when high and sink IOL = ${iol} mA when low.`, `Each input it drives draws IIH = ${iih} mA when high and IIL = ${iil} mA when low.`, 'What is the fan-out (the most inputs it can drive)?']
        : kind === 'pdp'
          ? [`A gate on a ${vcc} V supply draws ICCH = ${icch} mA with its output high and ICCL = ${iccl} mA with it low; tPLH = ${tplh} ns and tPHL = ${tphl} ns.`, 'What is its power-delay product in pJ (50% duty cycle)?']
          : [`A driving gate guarantees VOH(min) = ${voh} V and VOL(max) = ${vol} V. The gate it drives reads at least VIH(min) = ${vih} V as high and at most VIL(max) = ${vil} V as low.`, kind === 'nmh' ? 'What is the high-state noise margin in volts (negative if the levels do not match)?' : 'What is the low-state noise margin in volts (negative if the levels do not match)?'];
    return {
      prompt,
      ask: kind === 'nmh' ? 'NMH (V)' : kind === 'nml' ? 'NML (V)' : kind === 'fan' ? 'Fan-out' : 'Power-delay product (pJ)',
      kind: 'number',
      value,
      tolerance: kind === 'fan' ? 0 : kind === 'pdp' ? Math.max(0.05, value * 0.005) : 0.005,
      answer: fmtLogicFam(value),
      hint:
        kind === 'nmh'
          ? 'NMH = VOH(min) − VIH(min): how far the worst high output sits above the lowest voltage read as high.'
          : kind === 'nml'
            ? 'NML = VIL(max) − VOL(max): how far the worst low output sits below the highest voltage read as low.'
            : kind === 'fan'
              ? 'Fan-out is the smaller of ⌊IOH / IIH⌋ and ⌊IOL / IIL⌋.'
              : 'Average power = VCC × (ICCH + ICCL) / 2 in mW; tpd = (tPLH + tPHL) / 2 in ns; multiply them (mW × ns = pJ).',
      working: [out.answer],
    };
  },
  hydjump(r) {
    const b = pick(r, [1, 2, 2.5, 4, 5] as const);
    const y1 = pick(r, [0.1, 0.2, 0.25, 0.3, 0.4, 0.5] as const);
    const v1 = pick(r, [4, 5, 6, 8, 10] as const);
    const Q = Math.round(b * y1 * v1 * 1000) / 1000;
    const out = solveHydJump({ b, Q, y1 });
    const kind = pick(r, ['fr', 'y2', 'hl', 'yc'] as const);
    const value = kind === 'fr' ? out.fr1 : kind === 'y2' ? out.y2 : kind === 'hl' ? out.hl : out.yc;
    return {
      prompt: [`A horizontal rectangular channel ${b} m wide carries ${Q} m³/s. A hydraulic jump forms where the depth is ${y1} m (g = 9.81 m/s²).`, kind === 'fr' ? 'What is the Froude number before the jump?' : kind === 'y2' ? 'What is the depth just after the jump, in metres?' : kind === 'hl' ? 'What head is lost in the jump, in metres?' : 'What is the critical depth of this flow, in metres?'],
      ask: kind === 'fr' ? 'Fr1' : kind === 'y2' ? 'y2 (m)' : kind === 'hl' ? 'Head lost (m)' : 'Critical depth (m)',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.005),
      answer: fmtHydJump(value),
      hint:
        kind === 'fr'
          ? 'V1 = Q / (b·y1), then Fr1 = V1 / √(g·y1).'
          : kind === 'y2'
            ? 'Find Fr1 = V1 / √(g·y1), then y2 = (y1 / 2)·(√(1 + 8·Fr1²) − 1).'
            : kind === 'hl'
              ? 'Find y2 from the sequent-depth formula, then hL = (y2 − y1)³ / (4·y1·y2).'
              : 'q = Q / b per metre width, then yc = (q² / g)^(1/3).',
      working: [`q = ${fmtHydJump(out.q)} m²/s, critical depth ${fmtHydJump(out.yc)} m.`, out.answer],
    };
  },
  helspring(r) {
    const d = pick(r, [3, 4, 5, 6, 8, 10] as const);
    const C = pick(r, [5, 6, 8, 10] as const);
    const D = d * C;
    const n = pick(r, [6, 8, 10, 12] as const);
    const W = pick(r, [100, 200, 250, 400, 500, 800] as const);
    const out = solveHelSpring({ d, D, n, W, G: 80, tauAllow: 500 });
    const kind = pick(r, ['tau', 'delta', 'k', 'K'] as const);
    const value = kind === 'tau' ? out.tau : kind === 'delta' ? out.delta : kind === 'k' ? out.k : out.K;
    return {
      prompt: [`A close-coiled helical compression spring is made of ${d} mm steel wire with a mean coil diameter of ${D} mm and ${n} active coils (G = 80 GPa). It carries an axial load of ${W} N.`, kind === 'tau' ? 'What is the largest shear stress in the wire, using the Wahl factor, in MPa?' : kind === 'delta' ? 'What is the deflection, in mm?' : kind === 'k' ? 'What is the stiffness of the spring, in N/mm?' : 'What is the Wahl correction factor?'],
      ask: kind === 'tau' ? 'τ (MPa)' : kind === 'delta' ? 'δ (mm)' : kind === 'k' ? 'k (N/mm)' : 'Wahl factor K',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.005),
      answer: fmtHelSpring(value),
      hint:
        kind === 'tau'
          ? 'C = D/d, K = (4C − 1)/(4C − 4) + 0.615/C, then τ = K · 8WD/(πd³) with lengths in mm gives MPa.'
          : kind === 'delta'
            ? 'δ = 8WD³n/(Gd⁴), with G = 80 000 N/mm² and lengths in mm.'
            : kind === 'k'
              ? 'k = W/δ = Gd⁴/(8D³n), with G = 80 000 N/mm².'
              : 'C = D/d, then K = (4C − 1)/(4C − 4) + 0.615/C.',
      working: [`C = ${C}, K = ${fmtHelSpring(out.K)}, 8WD/(πd³) = ${fmtHelSpring(out.tauNominal)} MPa.`, out.answer],
    };
  },
  circconv(r) {
    const x = Array.from({ length: pick(r, [3, 4] as const) }, () => int(r, -2, 4));
    const h = Array.from({ length: pick(r, [2, 3, 4] as const) }, () => int(r, -1, 3));
    if (!x.some((v) => v !== 0)) x[0] = 1;
    if (!h.some((v) => v !== 0)) h[0] = 1;
    const N = Math.max(x.length, h.length) + int(r, 0, 1);
    const out = solveCircConv({ x, h, N });
    return {
      prompt: [`x[n] = {${x.map(fmtCircConv).join(', ')}} and h[n] = {${h.map(fmtCircConv).join(', ')}}, both starting at n = 0.`, `Find the ${N}-point circular convolution y[n] = x[n] ⊛ h[n].`],
      ask: `The ${N} samples of y, separated by spaces`,
      kind: 'text',
      answer: out.y.map((v) => String(v)).join(' '),
      hint: `Pad both to ${N} samples. y[n] = Σ x[k]·h[(n − k) mod ${N}]: row n of the circulant matrix of h times x. Or find the linear convolution and add every sample at n ≥ ${N} onto n − ${N}.`,
      working: [...out.terms, out.answer],
    };
  },
  reldiv(r) {
    const all = ['DBMS', 'OS', 'CN', 'AI'] as const;
    const divisor = all.filter(() => r() < 0.6);
    while (divisor.length < 2) {
      const c = pick(r, all);
      if (!divisor.includes(c)) divisor.push(c);
    }
    const sids = ['S1', 'S2', 'S3', 'S4'];
    const rows: string[][] = [];
    for (const sid of sids) {
      // Some students take every course of S; others miss one or more; extra courses never matter.
      const full = r() < 0.45;
      for (const c of all) if ((divisor.includes(c) && (full || r() < 0.55)) || (!divisor.includes(c) && r() < 0.4)) rows.push([sid, c]);
    }
    if (!rows.length) rows.push(['S1', divisor[0]!]);
    const order = [...divisor].sort((a, b) => all.indexOf(a) - all.indexOf(b));
    const out = solveRelDiv({ r: { columns: ['sid', 'course'], rows }, s: { columns: ['course'], rows: order.map((c) => [c]) } });
    const kind = out.result.length && r() < 0.6 ? 'list' : 'count';
    return {
      prompt: [`Enrolled(sid, course) has the rows ${rows.map((x) => `(${x[0]}, ${x[1]})`).join(', ')}.`, `Required(course) has the rows ${order.join(', ')}.`, kind === 'list' ? 'Which students are in Enrolled ÷ Required?' : 'How many students are in Enrolled ÷ Required?'],
      ask: kind === 'list' ? 'The students, in order (e.g. S1 S3)' : 'Number of students',
      kind: kind === 'list' ? 'text' : 'number',
      ...(kind === 'list' ? {} : { value: out.result.length, tolerance: 0 }),
      answer: kind === 'list' ? out.result.join(' ') : String(out.result.length),
      hint: 'A student is in the answer only if Enrolled has a row pairing them with every course in Required. Courses outside Required do not matter.',
      working: [...out.candidates.map((c) => `${c.label}: ${c.missing.length ? `missing ${c.missing.join(', ')}` : 'has every required course'}.`), out.answer],
    };
  },
  clipper(r) {
    const kind = pick<ClipperKind>(r, ['above', 'below', 'both', 'posclamp', 'negclamp']);
    const vm = pick(r, [5, 6, 8, 10, 12, 15, 20] as const);
    const vd = pick(r, [0, 0.7, 0.7, 0.3] as const);
    const vref = kind === 'both' ? int(r, 1, 4) : int(r, -4, 4);
    const vref2 = kind === 'both' ? -int(r, 1, 4) : 0;
    const out = solveClipper({ kind, vm, vd, vref, vref2 });
    const ask = pick(r, ['max', 'min', 'pp'] as const);
    const value = ask === 'max' ? out.max : ask === 'min' ? out.min : out.pp;
    const diode = vd === 0 ? 'an ideal diode' : `a ${vd === 0.7 ? 'silicon' : 'germanium'} diode (Vγ = ${vd} V)`;
    const bias = kind === 'both' ? `batteries V1 = ${vref} V (upper) and V2 = ${fmtClipper(vref2)} V (lower)` : vref === 0 ? 'no bias battery' : `a bias battery Vref = ${fmtClipper(vref)} V`;
    return {
      prompt: [`A ${CLIPPER_INFO[kind].name.toLowerCase()} uses ${diode} and ${bias}.`, `The input is vin = ${vm} sin ωt V.${kind === 'posclamp' || kind === 'negclamp' ? ' The RC time constant is much longer than one period.' : ''}`, ask === 'max' ? 'What is the highest value of vout, in volts?' : ask === 'min' ? 'What is the lowest value of vout, in volts?' : 'What is the peak-to-peak value of vout, in volts?'],
      ask: ask === 'max' ? 'Highest vout (V)' : ask === 'min' ? 'Lowest vout (V)' : 'Peak to peak (V)',
      kind: 'number',
      value,
      tolerance: 0.011,
      answer: fmtClipper(value),
      hint: CLIPPER_INFO[kind].rule + ' Put vin = +Vm and vin = −Vm through that rule to find the two extremes.',
      working: [...out.steps, out.answer],
    };
  },
  stateelim(r) {
    // A random complete DFA on A, B, C over {0, 1}, with A as the start state.
    const states = ['A', 'B', 'C'];
    let accept = states.filter(() => r() < 0.4);
    if (!accept.length) accept = [pick(r, states)];
    const lines = ['start: A', `accept: ${accept.join(' ')}`, ...states.flatMap((s) => ['0', '1'].map((x) => `${s} ${x} -> ${pick(r, states)}`))];
    const input = parseStateElim(lines.join('\n'), '', '').values!;
    const out = solveStateElim(input);
    const table = states.map((s) => `${s}: on 0 → ${input.automaton.delta[s]!['0']![0]}, on 1 → ${input.automaton.delta[s]!['1']![0]}`);
    const intro = [`A DFA has start state A and accepting state${accept.length === 1 ? '' : 's'} ${accept.join(', ')}.`, ...table];
    if (r() < 0.5) {
      const k = pick(r, states);
      const first = out.stages[0]!;
      const ins = first.states.filter((i) => i !== k && first.edges.some((e) => e.from === i && e.to === k));
      const outs = first.states.filter((j) => j !== k && first.edges.some((e) => e.from === k && e.to === j));
      const n = ins.length * outs.length;
      return {
        prompt: [...intro, `State elimination adds a new start S (S —ε→ A) and a new final F (each accepting state —ε→ F). If ${k} is removed first, how many paths i → ${k} → j (i, j ≠ ${k}) give new or changed labels?`],
        ask: 'Number of paths',
        kind: 'number',
        value: n,
        tolerance: 0,
        answer: String(n),
        hint: `Count the states with an edge into ${k} and the states with an edge out of ${k}, leaving out ${k}'s own self-loop, and remember the edges from S and to F. Every in-state pairs with every out-state.`,
        working: [`Edges into ${k}: ${ins.join(', ') || 'none'}. Edges out of ${k}: ${outs.join(', ') || 'none'}.`, `${ins.length} × ${outs.length} = ${n} path${n === 1 ? '' : 's'}.`],
      };
    }
    const tests = Array.from({ length: 4 }, () => Array.from({ length: int(r, 1, 4) }, () => pick(r, ['0', '1'])).join(''));
    const matched = tests.filter((t) => elimReMatches(out.re, [...t]));
    return {
      prompt: [...intro, `State elimination turns it into the regular expression ${out.regex}.`, `How many of these strings does the expression match: ${tests.join(', ')}?`],
      ask: 'Number of strings matched',
      kind: 'number',
      value: matched.length,
      tolerance: 0,
      answer: String(matched.length),
      hint: 'The expression describes exactly the strings the DFA accepts, so you can either read the expression or run each string through the DFA from A.',
      working: [`Removal order ${out.order.join(', ')}.`, ...tests.map((t) => `${t}: ${matched.includes(t) ? 'matched' : 'not matched'} (the DFA ${input.automaton.accept.includes(t.split('').reduce((st, ch) => input.automaton.delta[st]![ch]![0]!, 'A')) ? 'accepts' : 'rejects'} it).`)],
    };
  },
  addrcode(r) {
    const text = pick(r, ['X = (A + B) * (C + D)', 'X = A * B + C * D', 'Y = (A - B) / (C + D)', 'Y = A - B * C', 'Z = (A + B) * C - D', 'Z = A / (B - C * D)', 'X = (A + B * C) * (D - E)', 'W = A * (B + C) - D / E'] as const);
    const out = solveAddrCode(parseAddrCode(text).values!);
    const kind = pick<AddrKind>(r, ['three', 'two', 'one', 'zero', 'risc']);
    const prog = out.programs[kind];
    const askMem = r() < 0.35;
    const value = askMem ? prog.memRefs : prog.instructions;
    return {
      prompt: [`Evaluate ${text} on a ${ADDR_INFO[kind].name.toLowerCase()} machine.`, ADDR_INFO[kind].rule, askMem ? 'How many data memory references (reads and writes of operands, not instruction fetches) does the shortest usual program make?' : 'How many instructions does the shortest usual program need, including storing the result?'],
      ask: askMem ? 'Memory references' : 'Instructions',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        kind === 'zero'
          ? 'Write the expression in postfix: every operand becomes a PUSH, every operator an instruction, then one POP stores the result.'
          : kind === 'risc'
            ? 'LOAD every operand into a register, one register-to-register instruction per operator, then one STORE.'
            : kind === 'one'
              ? 'Keep the running value in AC; when both sides of an operator need work, STORE one side in a temporary T first.'
              : kind === 'two'
                ? 'MOV the left operand into a register, then apply each operator with the register as destination; finish with MOV to the result.'
                : 'One instruction per operator, writing the last one straight to the result.',
      working: [...prog.code.map((c) => `${c.text}   ${c.effect}`), `${prog.instructions} instructions, ${prog.memRefs} memory references.`],
    };
  },
  pairwise(r) {
    const n = int(r, 3, 5);
    const names = ['Browser', 'OS', 'Network', 'Language', 'Screen'];
    const sizes = Array.from({ length: n }, () => int(r, 2, 4));
    const out = solvePairwise({ params: sizes.map((k, i) => ({ name: names[i]!, values: Array.from({ length: k }, (_, v) => `${names[i]![0]}${v + 1}`) })) });
    const kind = pick(r, ['pairs', 'exhaustive', 'bound'] as const);
    const value = kind === 'pairs' ? out.totalPairs : kind === 'exhaustive' ? out.exhaustive : out.lowerBound;
    const sorted = [...sizes].sort((a, b) => b - a);
    return {
      prompt: [`A form is tested with ${n} parameters: ${sizes.map((k, i) => `${names[i]} (${k} values)`).join(', ')}.`, kind === 'pairs' ? 'How many different value pairs (one value from each of two parameters) must a pairwise test set cover?' : kind === 'exhaustive' ? 'How many test cases would testing every combination take?' : 'What is the smallest number of test cases any pairwise test set could have?'],
      ask: kind === 'pairs' ? 'Value pairs' : kind === 'exhaustive' ? 'Test cases' : 'Fewest test cases',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: kind === 'pairs' ? 'For every two parameters multiply their numbers of values, then add over all pairs of parameters.' : kind === 'exhaustive' ? 'Multiply the numbers of values of all the parameters.' : 'The two parameters with the most values must meet in every combination, so multiply the two largest value counts.',
      working: [kind === 'pairs' ? `Sum over parameter pairs of the products = ${out.totalPairs}.` : kind === 'exhaustive' ? `${sizes.join(' × ')} = ${out.exhaustive}.` : `${sorted[0]} × ${sorted[1]} = ${out.lowerBound}.`, `The IPOG strategy finds ${out.tests.length} tests here.`],
    };
  },
  ipv6(r) {
    const kind = pick(r, ['compress', 'subnets', 'zeros'] as const);
    if (kind === 'subnets') {
      const p = int(r, 40, 60);
      const value = 2 ** (64 - p);
      return {
        prompt: [`An ISP gives a company the prefix 2001:db8:${int(r, 1, 15).toString(16)}00::/${p}.`, 'Every LAN uses a /64 subnet.'],
        ask: 'Number of /64 subnets',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: 'The bits between the prefix length and 64 number the subnets: 2 to the power (64 − prefix length).',
        working: [`64 − ${p} = ${64 - p} subnet bits.`, `2^${64 - p} = ${value} subnets.`],
      };
    }
    const groups = Array.from({ length: 8 }, () => (r() < 0.5 ? 0 : r() < 0.4 ? int(r, 1, 255) : int(r, 256, 65535)));
    groups[0] = pick(r, [0x2001, 0xfe80, 0xfd00, 0x2400]);
    groups[int(r, 2, 4)] = 0;
    groups[int(r, 3, 5)] = 0;
    const comp = ipv6Compress(groups);
    const run = ipv6ZeroRun(groups);
    if (kind === 'zeros' && run.length) {
      return {
        prompt: [`The compressed IPv6 address is ${comp}.`, 'How many groups of zeros does the :: stand for?'],
        ask: 'Zero groups',
        kind: 'number',
        value: run.length,
        tolerance: 0,
        answer: String(run.length),
        hint: 'An address has 8 groups: subtract the groups written out from 8.',
        working: [`${comp.split('::').map((x) => (x ? x.split(':').length : 0)).join(' + ')} groups are written, so :: stands for 8 − ${8 - run.length} = ${run.length}.`, `Full form: ${ipv6Full(groups)}.`],
      };
    }
    return {
      prompt: [`Write this IPv6 address in its shortest standard (RFC 5952) form:`, ipv6Full(groups)],
      ask: 'Compressed address',
      kind: 'text',
      answer: comp,
      hint: 'Drop the leading zeros of each group, then replace the longest run of two or more zero groups (the first if two are equal) with :: once.',
      working: [`Without leading zeros: ${groups.map((g) => g.toString(16)).join(':')}.`, run.length ? `Longest zero run: ${run.length} groups from group ${run.start + 1}, giving ${comp}.` : `No run of two zero groups, so ${comp}.`],
    };
  },
  stable(r) {
    const P = ['A', 'B', 'C'];
    const R = ['X', 'Y', 'Z'];
    const shuffle = <T>(xs: readonly T[]) => {
      const a = [...xs];
      for (let i = a.length - 1; i > 0; i--) {
        const j = int(r, 0, i);
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      return a;
    };
    const prefs: Record<string, string[]> = {};
    for (const p of P) prefs[p] = shuffle(R);
    for (const x of R) prefs[x] = shuffle(P);
    const out = solveStable({ proposers: P, receivers: R, prefs });
    const kind = pick(r, ['partner', 'proposals', 'count'] as const);
    const who = pick(r, P);
    const lines = [...P, ...R].map((n) => `${n}: ${prefs[n]!.join(' > ')}`);
    const trace = out.steps.map((s, i) => `${i + 1}. ${s.note}`);
    if (kind === 'count')
      return {
        prompt: ['Preferences, best first:', ...lines, 'How many stable matchings are there?'],
        ask: 'Stable matchings',
        kind: 'number',
        value: out.allStable.length,
        tolerance: 0,
        answer: String(out.allStable.length),
        hint: 'Check each of the 6 ways to pair them for a blocking pair: two people who both prefer each other to their partners.',
        working: [`Proposer-optimal (A, B, C propose): ${showMatching(P, out.matching)}.`, `Receiver-optimal (X, Y, Z propose): ${showMatching(P, out.reversed)}.`, `Stable: ${out.allStable.map((m) => showMatching(P, m)).join('; ')}.`],
      };
    if (kind === 'proposals')
      return {
        prompt: ['Preferences, best first:', ...lines, 'A, B and C propose with Gale–Shapley (a rejected proposer tries again at once).'],
        ask: 'Number of proposals',
        kind: 'number',
        value: out.steps.length,
        tolerance: 0,
        answer: String(out.steps.length),
        hint: 'Each free proposer asks the best receiver not yet asked; a receiver keeps the proposer it likes more. Count every proposal until all are matched.',
        working: trace,
      };
    return {
      prompt: ['Preferences, best first:', ...lines, `A, B and C propose with Gale–Shapley. Who is ${who} matched with?`],
      ask: `${who}'s partner`,
      kind: 'text',
      answer: out.matching[who]!,
      hint: 'Each free proposer asks the best receiver not yet asked; a receiver keeps the proposer it likes more and lets the other go.',
      working: [...trace, `Result: ${showMatching(P, out.matching)}.`],
    };
  },
  ode2(r) {
    const kind = pick(r, ['pi', 'yat', 'beta'] as const);
    const sgn = (v: number, sym: string) => (v === 0 ? '' : `${v < 0 ? ' − ' : ' + '}${Math.abs(v) === 1 && sym ? '' : Math.abs(v)}${sym}`);
    if (kind === 'beta') {
      const al = int(r, -3, 0);
      const be = int(r, 1, 4);
      const [b, c] = [-2 * al, al * al + be * be];
      const out = solveOde2(parseOde2('1', String(b), String(c), '0').values!);
      return {
        prompt: [`Solve y″${sgn(b, 'y′')}${sgn(c, 'y')} = 0.`, 'The complementary function is e^(αx)(C₁cos βx + C₂sin βx). What is β?'],
        ask: 'β',
        kind: 'number',
        value: be,
        tolerance: 0.001,
        answer: String(be),
        hint: 'Solve the auxiliary equation m² + bm + c = 0; complex roots α ± βi give e^(αx)(C₁cos βx + C₂sin βx).',
        working: [out.auxText, out.rootsText, `y = ${out.cfText}.`],
      };
    }
    if (kind === 'pi') {
      let b = int(r, -4, 5);
      let c = int(r, -3, 6);
      const m = pick(r, [-2, -1, 1, 2, 3]);
      const k = int(r, 1, 9);
      if (b === 0 && c === 0) b = 1;
      if (m * m + b * m + c === 0) c += 1;
      const out = solveOde2(parseOde2('1', String(b), String(c), `${k}e^(${m}x)`).values!);
      const A = k / (m * m + b * m + c);
      return {
        prompt: [`Find the particular integral of y″${sgn(b, 'y′')}${sgn(c, 'y')} = ${k}e^(${m}x).`, `It has the form A·e^(${m}x). What is A?`],
        ask: 'A',
        kind: 'number',
        value: A,
        tolerance: 0.006,
        answer: r2(A).replace('-', '−'),
        hint: '1/f(D) · e^(kx) = e^(kx)/f(k) when f(k) ≠ 0: put D = k into D² + bD + c.',
        working: out.piSteps,
      };
    }
    const m1 = int(r, -3, 1);
    const m2 = int(r, -3, 1);
    const b = -(m1 + m2);
    const c = m1 * m2;
    const y0 = int(r, -2, 3);
    const v0 = int(r, -3, 3);
    const out = solveOde2(parseOde2('1', String(b), String(c), '0', String(y0), String(v0), '1').values!);
    return {
      prompt: [`Solve y″${sgn(b, 'y′')}${sgn(c, 'y')} = 0 with y(0) = ${String(y0).replace('-', '−')} and y′(0) = ${String(v0).replace('-', '−')}.`, 'What is y(1)? (Two decimal places.)'],
      ask: 'y(1)',
      kind: 'number',
      value: out.yEnd!,
      tolerance: 0.011,
      answer: r2(out.yEnd!).replace('-', '−'),
      hint: 'Find the roots of the auxiliary equation, write the complementary function with C₁ and C₂, then use y(0) and y′(0) to find them.',
      working: [out.auxText, out.rootsText, `General: ${out.general}.`, `C₁ = ${sig4(out.c1!)}, C₂ = ${sig4(out.c2!)}: ${out.solution}.`, `y(1) = ${sig4(out.yEnd!)}.`],
    };
  },
  moments(r) {
    const A = int(r, 2, 30);
    const m1 = pick(r, [-3, -2, -1, 1, 2, 3]);
    const m2 = m1 * m1 + int(r, 2, 20);
    // Only moments a real distribution can have: β2 ≥ β1 + 1.
    let m3 = 0;
    let m4 = 0;
    let out = solveMoments({ mode: 'moments', rows: [], grouped: false, origin: A, given: [m1, m2, 3 * m2 * m1 - 2 * m1 ** 3, 4 * m2 * m2] });
    for (let i = 0; i < 30; i++) {
      const t3 = int(r, -60, 60);
      const t4 = int(r, 2 * m2 * m2, 4 * m2 * m2 + 200);
      const o = solveMoments({ mode: 'moments', rows: [], grouped: false, origin: A, given: [m1, m2, t3, t4] });
      if (o.central[3] > 0 && o.beta2 >= o.beta1 + 1) {
        [m3, m4, out] = [t3, t4, o];
        break;
      }
    }
    if (!m4) [m3, m4] = [out.input.given![2]!, out.input.given![3]!];
    const kind = pick(r, ['mean', 'mu2', 'mu3', 'mu4', 'beta2'] as const);
    const neg = (v: number) => String(v).replace('-', '−');
    const value = kind === 'mean' ? out.mean : kind === 'mu2' ? out.central[1] : kind === 'mu3' ? out.central[2] : kind === 'mu4' ? out.central[3] : out.beta2;
    const name = { mean: 'the mean', mu2: 'the variance μ2', mu3: 'the third central moment μ3', mu4: 'the fourth central moment μ4', beta2: 'β2 = μ4/μ2²' }[kind];
    return {
      prompt: [`The first four moments of a distribution about x = ${A} are ${neg(m1)}, ${m2}, ${neg(m3)} and ${m4}.`, `Find ${name}.`],
      ask: kind === 'mean' ? 'Mean' : kind === 'beta2' ? 'β2' : kind === 'mu2' ? 'μ2' : kind === 'mu3' ? 'μ3' : 'μ4',
      kind: 'number',
      value,
      tolerance: kind === 'beta2' ? 0.006 : 0.001,
      answer: kind === 'beta2' ? r2(value).replace('-', '−') : neg(value),
      hint: 'Mean = A + μ′1; μ2 = μ′2 − μ′1²; μ3 = μ′3 − 3μ′2μ′1 + 2μ′1³; μ4 = μ′4 − 4μ′3μ′1 + 6μ′2μ′1² − 3μ′1⁴; β2 = μ4/μ2².',
      working: out.steps,
    };
  },
  friction(r) {
    const W = int(r, 5, 60) * 10;
    const theta = int(r, 20, 45);
    const mu = int(r, 10, 40) / 100;
    const alpha = pick(r, [0, 0, 10, 15, 20]);
    const out = solveFriction({ W, theta, mu, alpha, P: null });
    const kind = pick(r, ['up', 'up', 'down', 'best', 'repose'] as const);
    if (kind === 'repose')
      return {
        prompt: [`The coefficient of friction between a block and a plank is ${mu}.`, 'To what angle can the plank be tilted before the block starts to slide (the angle of repose)?'],
        ask: 'Angle of repose (degrees)',
        kind: 'number',
        value: out.phi,
        tolerance: 0.06,
        answer: r2(out.phi),
        hint: 'The block slides when tan θ exceeds μ, so the angle of repose is tan⁻¹ μ, the angle of friction.',
        working: [out.steps[0]!],
      };
    if (kind === 'best')
      return {
        prompt: [`A block of weight ${W} N rests on a ${theta}° slope with μ = ${mu}.`, 'What is the least pull that can start it up the slope, whatever its direction?'],
        ask: 'Least pull (N)',
        kind: 'number',
        value: out.best.P,
        tolerance: Math.max(0.06, out.best.P * 0.002),
        answer: r2(out.best.P),
        hint: 'The pull is least when it acts at the angle of friction φ above the slope; then P = W sin(θ + φ).',
        working: [out.steps[0]!, out.steps[4]!],
      };
    const down = kind === 'down' && !out.selfLocking && out.down !== null;
    const value = down ? out.down! : out.up!;
    return {
      prompt: [`A block of weight ${W} N lies on a slope at ${theta}° with μ = ${mu}.`, `A pull P acts ${alpha ? `at ${alpha}° above the slope` : 'along the slope'}, up the slope.`, down ? 'What P just stops the block sliding down?' : 'What P just starts the block moving up?'],
      ask: 'P (N)',
      kind: 'number',
      value,
      tolerance: Math.max(0.06, value * 0.002),
      answer: r2(value),
      hint: down ? 'Friction acts up the slope: P cos α + μ(W cos θ − P sin α) = W sin θ.' : 'Friction acts down the slope: P cos α = W sin θ + μ(W cos θ − P sin α).',
      working: [out.steps[1]!, down ? out.steps[3]! : out.steps[2]!],
    };
  },
  mutual(r) {
    const L1 = int(r, 2, 40) * 5;
    const L2 = int(r, 2, 40) * 5;
    const k = int(r, 1, 9) / 10;
    const conn = pick<MutualConn>(r, ['sa', 'so', 'pa', 'po']);
    const out = solveMutual({ L1, L2, k, I: 1, conn });
    const kind = pick(r, ['M', 'L', 'L', 'test'] as const);
    if (kind === 'M')
      return {
        prompt: [`Two coils of ${L1} mH and ${L2} mH have a coupling coefficient k = ${k}.`, 'What is their mutual inductance?'],
        ask: 'M (mH)',
        kind: 'number',
        value: out.M,
        tolerance: Math.max(0.02, out.M * 0.002),
        answer: r2(out.M),
        hint: 'M = k√(L1 L2).',
        working: [out.steps[0]!],
      };
    if (kind === 'test') {
      const la = r2(out.L.sa);
      const lo = r2(out.L.so);
      const M = (Number(la) - Number(lo)) / 4;
      return {
        prompt: [`Two coupled coils are joined in series. One way round the pair measures ${la} mH; with one coil reversed it measures ${lo} mH.`, 'What is the mutual inductance?'],
        ask: 'M (mH)',
        kind: 'number',
        value: M,
        tolerance: Math.max(0.02, M * 0.002),
        answer: r2(M),
        hint: 'Aiding gives L1 + L2 + 2M and opposing gives L1 + L2 − 2M, so their difference is 4M.',
        working: [out.steps[1]!, out.steps[2]!, `M = (${la} − ${lo})/4 = ${r2(M)} mH.`],
      };
    }
    const name = MUTUAL_CONNS.find((x) => x.id === conn)!.name;
    const value = out.L[conn];
    return {
      prompt: [`Two coils of ${L1} mH and ${L2} mH with k = ${k} are connected in ${name}.`, 'What is the equivalent inductance?'],
      ask: 'Equivalent inductance (mH)',
      kind: 'number',
      value,
      tolerance: Math.max(0.02, value * 0.002),
      answer: r2(value),
      hint: conn[0] === 's' ? `Series: L = L1 + L2 ${conn === 'sa' ? '+' : '−'} 2M with M = k√(L1 L2).` : `Parallel: L = (L1 L2 − M²)/(L1 + L2 ${conn === 'pa' ? '−' : '+'} 2M) with M = k√(L1 L2).`,
      working: [out.steps[0]!, out.steps[{ sa: 1, so: 2, pa: 3, po: 4 }[conn]]!],
    };
  },
  engine(r) {
    const D = int(r, 14, 24) * 5;
    const L = int(r, 16, 28) * 5;
    const N = int(r, 10, 30) * 100;
    const cylinders = pick(r, [1, 2, 4, 6]);
    const strokes = pick(r, [4, 4, 2] as const);
    const imep = int(r, 50, 100) / 10;
    const CV = pick(r, [42000, 43000, 44000]);
    const first = solveEngine({ D, L, N, cylinders, strokes, imep, T: 1, fuel: 1, CV });
    const T = Math.max(1, Math.round((first.IP * (int(r, 65, 90) / 100) * 60000) / (2 * Math.PI * N)));
    const bp = (2 * Math.PI * N * T) / 60000;
    const fuel = Math.max(0.1, Math.round(((bp / (int(r, 25, 38) / 100)) * 3600 * 10) / CV) / 10);
    const out = solveEngine({ D, L, N, cylinders, strokes, imep, T, fuel, CV });
    const kind = pick(r, ['IP', 'BP', 'mech', 'brake', 'bsfc'] as const);
    const desc = `A ${cylinders}-cylinder ${strokes === 4 ? 'four' : 'two'}-stroke engine has a bore of ${D} mm and a stroke of ${L} mm. At ${N} rpm the indicated mean effective pressure is ${imep} bar and the brake torque is ${T} N·m.`;
    const fuelLine = `It uses ${fuel} kg of fuel per hour, of calorific value ${CV} kJ/kg.`;
    const q = {
      IP: { ask: 'Indicated power (kW)', value: out.IP, prompt: [desc], hint: 'IP = pm × Vs × power strokes per second, with Vs = (π/4)D²L and one power stroke every two revolutions in a four-stroke engine.', working: out.steps.slice(0, 3) },
      BP: { ask: 'Brake power (kW)', value: out.BP, prompt: [desc], hint: 'BP = 2πNT/60.', working: [out.steps[3]!] },
      mech: { ask: 'Mechanical efficiency (%)', value: out.etaMech * 100, prompt: [desc], hint: 'ηm = BP/IP, with IP from the mean effective pressure and BP from the torque.', working: out.steps.slice(0, 5) },
      brake: { ask: 'Brake thermal efficiency (%)', value: out.etaBrake * 100, prompt: [desc, fuelLine], hint: 'Brake thermal efficiency = BP/(ṁf × CV), with ṁf in kg/s.', working: [out.steps[3]!, out.steps[5]!] },
      bsfc: { ask: 'BSFC (kg/kWh)', value: out.bsfc, prompt: [desc, fuelLine], hint: 'BSFC = fuel used per hour ÷ brake power in kW.', working: [out.steps[3]!, out.steps[6]!] },
    }[kind];
    return {
      prompt: q.prompt,
      ask: q.ask,
      kind: 'number',
      value: q.value,
      tolerance: Math.max(kind === 'bsfc' ? 0.002 : 0.02, q.value * 0.003),
      answer: kind === 'bsfc' ? String(Math.round(q.value * 1000) / 1000) : r2(q.value),
      hint: q.hint,
      working: q.working,
    };
  },
  roc(r) {
    const n = int(r, 6, 8);
    const pool = Array.from({ length: 19 }, (_, i) => (i + 1) * 5);
    const scores: number[] = [];
    while (scores.length < n) {
      const v = pick(r, pool);
      if (!scores.includes(v)) scores.push(v);
    }
    scores.sort((a, b) => b - a);
    const labels = scores.map((sc) => (r() < sc / 100 ? 1 : 0) as 0 | 1);
    labels[int(r, 0, 2)] = 1;
    labels[int(r, n - 3, n - 1)] = 0;
    const examples = scores.map((sc, i) => ({ score: sc / 100, label: labels[i]! }));
    const th = examples[int(r, 1, n - 2)]!.score;
    const out = solveRoc({ examples, threshold: th });
    const kind = pick(r, ['auc', 'auc', 'tpr', 'fpr'] as const);
    const list = examples.map((e) => `${e.score} (${e.label ? 'positive' : 'negative'})`).join(', ');
    const prompt = [`A classifier gives these scores, each with the true class: ${list}.`];
    if (kind === 'auc')
      return {
        prompt: [...prompt, 'What is the area under the ROC curve?'],
        ask: 'AUC',
        kind: 'number',
        value: out.auc,
        tolerance: 0.006,
        answer: String(Math.round(out.auc * 1000) / 1000),
        hint: 'AUC is the fraction of (positive, negative) pairs in which the positive has the higher score.',
        working: [out.steps[0]!, out.steps[3]!],
      };
    const value = kind === 'tpr' ? out.at.tpr : out.at.fpr;
    return {
      prompt: [...prompt, `It predicts positive when the score is at least ${th}. What is the ${kind === 'tpr' ? 'true' : 'false'} positive rate?`],
      ask: kind === 'tpr' ? 'TPR' : 'FPR',
      kind: 'number',
      value,
      tolerance: 0.006,
      answer: r2(value),
      hint: kind === 'tpr' ? 'TPR = TP/P: the share of all positives that score at least the threshold.' : 'FPR = FP/N: the share of all negatives that score at least the threshold.',
      working: [out.steps[5]!],
    };
  },
  segmem(r) {
    const n = int(r, 3, 5);
    const lens = Array.from({ length: n }, () => int(r, 2, 15) * 100);
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = int(r, 0, i);
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    const bases: number[] = [];
    let at = int(r, 0, 5) * 100;
    for (const i of order) {
      bases[i] = at;
      at += lens[i]! + int(r, 0, 8) * 100;
    }
    const memory = at + int(r, 0, 5) * 100;
    const table = lens.map((limit, i) => ({ base: bases[i]!, limit }));
    const s = int(r, 0, n - 1);
    const d = int(r, 0, lens[s]! - 1);
    const out = solveSegmentation({ table, memory, addresses: [{ s, d }] });
    const kind = pick(r, ['phys', 'phys', 'phys', 'hole', 'free'] as const);
    const prompt = [`A segment table (base, limit): ${table.map((t, i) => `segment ${i}: ${t.base}, ${t.limit}`).join('; ')}. Memory is ${memory} bytes.`];
    if (kind === 'phys')
      return {
        prompt: [...prompt, `What physical address does the logical address (${s}, ${d}) map to?`],
        ask: 'Physical address',
        kind: 'number',
        value: out.rows[0]!.physical!,
        tolerance: 0,
        answer: String(out.rows[0]!.physical),
        hint: 'Check the offset is below the segment’s limit, then add it to the segment’s base.',
        working: [out.steps[1]!],
      };
    const value = kind === 'hole' ? out.largestHole : out.free;
    return {
      prompt: [...prompt, kind === 'hole' ? 'What is the size of the largest free hole?' : 'How many bytes of memory are free in all?'],
      ask: kind === 'hole' ? 'Largest hole (bytes)' : 'Free memory (bytes)',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Sort the segments by base; every gap between one segment’s end and the next base (and before the first and after the last) is a hole.',
      working: [out.steps.at(-1)!],
    };
  },
  prienc(r) {
    const n = pick(r, [4, 8, 8]);
    const priority = pick(r, ['high', 'high', 'low'] as const);
    const bits = Array.from({ length: n }, () => (r() < 0.4 ? 1 : 0));
    if (!bits.some(Boolean)) bits[int(r, 0, n - 1)] = 1;
    const out = solvePriorityEncoder({ bits, priority });
    const outs = Array.from({ length: out.k }, (_, j) => `Y${out.k - 1 - j}`).join(' ');
    return {
      prompt: [
        `A ${n}-to-${out.k} priority encoder with active-high inputs, in which the ${priority === 'high' ? 'highest' : 'lowest'}-numbered active input wins.`,
        `Its inputs D${n - 1}…D0 are ${[...bits].reverse().join('')}. What are the outputs ${outs}?`,
      ],
      ask: `${outs} (${out.k} bits)`,
      kind: 'text',
      answer: out.code,
      hint: `Find the ${priority === 'high' ? 'leftmost' : 'rightmost'} 1 in the input, take its input number, and write it in ${out.k} bits.`,
      working: out.steps.slice(0, 3),
    };
  },
  sigops(r) {
    const len = int(r, 4, 6);
    const samples = Array.from({ length: len }, () => int(r, -3, 5));
    const start = int(r, -2, 0);
    const k = pick(r, [-1, -1, 1, 2, -2]);
    const m = int(r, -3, 3);
    const out = solveSigOps({ samples, start, k, m });
    const xs = `x[n] = ${samples.join(', ').replace(/-/g, '−')} for n = ${String(start).replace('-', '−')} to ${String(start + len - 1).replace('-', '−')} (zero elsewhere).`;
    const kind = pick(r, ['y', 'y', 'even'] as const);
    if (kind === 'even') {
      const n = int(r, 1, Math.max(1, Math.max(Math.abs(start), Math.abs(start + len - 1))));
      const value = (sigAt({ start, values: samples }, n) + sigAt({ start, values: samples }, -n)) / 2;
      return {
        prompt: [xs, `What is the even part xe[${n}]?`],
        ask: `xe[${n}]`,
        kind: 'number',
        value,
        tolerance: 0.001,
        answer: String(value).replace('-', '−'),
        hint: `xe[n] = (x[n] + x[−n])/2, so add x[${n}] and x[−${n}] and halve.`,
        working: [out.steps[4]!],
      };
    }
    const i = int(r, 0, out.y.values.length - 1);
    const n = out.y.start + i;
    const value = out.y.values[i]!;
    const t = out.answer.slice(out.answer.indexOf('x['), out.answer.indexOf(']') + 1);
    return {
      prompt: [xs, `For y[n] = ${t}, what is y[${String(n).replace('-', '−')}]?`],
      ask: `y[${String(n).replace('-', '−')}]`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value).replace('-', '−'),
      hint: 'Put the value of n into the bracket to find which sample of x it reads; outside the given samples x is 0.',
      working: out.steps.slice(1, 4),
    };
  },
  mutation(r) {
    const p = pick(r, MUTATION_PROGRAMS);
    const near = [40, 39, 41, 75, 74, 76];
    const val = () => (p.id === 'pass' && r() < 0.6 ? pick(r, near) : int(r, 0, 100));
    const tests: [number, number][] = Array.from({ length: int(r, 1, 3) }, () => [val(), val()]);
    const out = solveMutation({ program: p.id, tests });
    const ts = tests.map(([a, b]) => `(${a}, ${b})`).join('; ');
    const kind = pick(r, ['score', 'killed'] as const);
    const prompt = [
      `Program "${p.name}" (inputs ${p.inputs[0]}, ${p.inputs[1]}, whole numbers 0 to 100): ${p.code}`,
      `Its mutants: ${p.mutants.map((m) => `${m.id}: ${m.change}`).join('; ')}.`,
      `Tests (${p.inputs[0]}, ${p.inputs[1]}): ${ts}.`,
    ];
    if (kind === 'killed')
      return {
        prompt: [...prompt, 'How many of the mutants do these tests kill?'],
        ask: 'Mutants killed',
        kind: 'number',
        value: out.killed,
        tolerance: 0,
        answer: String(out.killed),
        hint: 'Run each test through the original and through each mutant; a mutant is killed when any test gives a different output.',
        working: out.steps.slice(0, -1),
      };
    return {
      prompt: [...prompt, 'What is the mutation score, in per cent? (Leave equivalent mutants out.)'],
      ask: 'Mutation score (%)',
      kind: 'number',
      value: out.score,
      tolerance: 0.5,
      answer: String(Number(out.score.toFixed(2))),
      hint: 'Find the equivalent mutants (no input can tell them apart), then score = killed ÷ (all mutants − equivalent) × 100.',
      working: out.steps,
    };
  },
  nat(r) {
    const hosts = ['192.168.1.10', '192.168.1.11', '192.168.1.12'].slice(0, int(r, 2, 3));
    const servers = [{ ip: '93.184.216.34', port: 80 }, { ip: '142.250.1.1', port: 443 }, { ip: '8.8.8.8', port: 53 }];
    const start = pick(r, [1024, 5000, 6000, 40000]);
    const n = int(r, 3, 5);
    const events: NatEvent[] = Array.from({ length: n }, () => ({ dir: 'out', src: { ip: pick(r, hosts), port: pick(r, [50000, 50001]) }, dst: pick(r, servers) }));
    const out = solveNat({ mode: 'pat', publicIp: '203.0.113.5', pool: 1, startPort: start, events });
    const list = events.map((e, i) => `${i + 1}) ${e.src.ip}:${e.src.port} → ${e.dst.ip}:${e.dst.port}`).join('; ');
    const prompt = [`A home router does PAT with public address 203.0.113.5; new entries take public ports ${start}, ${start + 1}, … in order, and a repeat from the same inside address and port reuses its entry.`, `Outgoing packets: ${list}.`];
    if (r() < 0.5) {
      const k = int(r, 1, n);
      const value = out.rows[k - 1]!.after!.src.port;
      return {
        prompt: [...prompt, `Which public port does packet ${k} leave from?`],
        ask: 'Public port',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: 'Give each new (inside address, port) pair the next free port; a pair seen before keeps its port.',
        working: out.steps.slice(1, k + 1),
      };
    }
    return {
      prompt: [...prompt, 'How many entries does the NAT table hold at the end?'],
      ask: 'NAT entries',
      kind: 'number',
      value: out.entries.length,
      tolerance: 0,
      answer: String(out.entries.length),
      hint: 'Count the different (inside address, inside port) pairs: in PAT each one gets its own entry.',
      working: [out.steps.at(-1)!],
    };
  },
  mesi(r) {
    const protocol = pick(r, ['mesi', 'msi'] as const);
    const cores = int(r, 2, 3);
    const ops: MesiOp[] = Array.from({ length: int(r, 4, 6) }, () => ({ kind: pick(r, ['R', 'W'] as const), p: int(r, 1, cores) }));
    const out = solveMesi({ protocol, cores, ops });
    const name = protocol.toUpperCase();
    const trace = ops.map((o) => `${o.kind}${o.p}`).join(' ');
    const prompt = [
      `${cores} processors share one memory block with the ${name} snooping protocol; every cache starts in I.`,
      `Accesses in order (R = read, W = write, number = processor): ${trace}.`,
    ];
    const kind = pick(r, ['state', 'bus', 'wb'] as const);
    if (kind === 'state') {
      const p = int(r, 1, cores);
      const s = out.final[p - 1]!;
      return {
        prompt: [...prompt, `In which state (M, E, S or I) is the block in P${p}'s cache at the end?`],
        ask: `Final state of P${p}`,
        kind: 'text',
        answer: s,
        hint: protocol === 'mesi' ? 'A read miss with no other copy loads E, otherwise S; any write leaves the writer in M and every other copy in I; a read by another processor turns M or E into S.' : 'A read miss loads S; any write leaves the writer in M and every other copy in I; a read by another processor turns M into S.',
        working: out.steps,
      };
    }
    if (kind === 'bus')
      return {
        prompt: [...prompt, 'How many bus transactions (BusRd, BusRdX and BusUpgr together) are there?'],
        ask: 'Bus transactions',
        kind: 'number',
        value: out.busTotal,
        tolerance: 0,
        answer: String(out.busTotal),
        hint: protocol === 'mesi' ? 'Every miss (state I) needs BusRd or BusRdX, and a write to an S block needs BusUpgr; hits in M, E (writes too) and S (reads) use no bus.' : 'Every miss (state I) needs BusRd or BusRdX, and a write to an S block needs BusUpgr; reads in M or S and writes in M use no bus.',
        working: out.steps,
      };
    return {
      prompt: [...prompt, 'How many times is a modified copy written back (flushed) to memory?'],
      ask: 'Write-backs',
      kind: 'number',
      value: out.writeBacks,
      tolerance: 0,
      answer: String(out.writeBacks),
      hint: 'A cache in M flushes the block whenever it snoops a BusRd or BusRdX from another processor.',
      working: out.steps,
    };
  },
  spantree(r) {
    const family = pick(r, ['graph', 'graph', 'complete', 'bipartite'] as const);
    if (family === 'complete') {
      const n = int(r, 3, 7);
      const value = n ** (n - 2);
      return {
        prompt: [`How many spanning trees does the complete graph K${n} have?`],
        ask: 'Spanning trees',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: "Use Cayley's formula, or the matrix-tree theorem: every cofactor of the Laplacian of Kₙ is nⁿ⁻².",
        working: [`Cayley: ${n}^(${n} − 2) = ${n}^${n - 2} = ${value}.`],
      };
    }
    if (family === 'bipartite') {
      const m = int(r, 2, 3);
      const n = int(r, 2, 4);
      const value = m ** (n - 1) * n ** (m - 1);
      return {
        prompt: [`How many spanning trees does the complete bipartite graph K${m},${n} have?`],
        ask: 'Spanning trees',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: 'For K(m, n) the matrix-tree theorem gives m^(n − 1) · n^(m − 1).',
        working: [`${m}^(${n} − 1) × ${n}^(${m} − 1) = ${m ** (n - 1)} × ${n ** (m - 1)} = ${value}.`],
      };
    }
    const nv = int(r, 4, 5);
    const vertices = 'ABCDE'.slice(0, nv).split('');
    const edges: SpanEdge[] = vertices.map((_, i) => ({ u: i, v: (i + 1) % nv }));
    const chords: SpanEdge[] = [];
    for (let i = 0; i < nv; i++) for (let j = i + 2; j < nv; j++) if (!(i === 0 && j === nv - 1)) chords.push({ u: i, v: j });
    for (let k = int(r, 1, Math.min(3, chords.length)); k > 0; k--) edges.push(chords.splice(int(r, 0, chords.length - 1), 1)[0]!);
    const out = solveSpanTree({ vertices, edges, removed: 0 });
    return {
      prompt: [`A graph has vertices ${vertices.join(', ')} and edges ${edges.map((_, k) => showSpanEdge(out.input, k)).join(', ')}.`, 'How many spanning trees does it have?'],
      ask: 'Spanning trees',
      kind: 'number',
      value: out.count,
      tolerance: 0,
      answer: String(out.count),
      hint: 'Build the Laplacian L = D − A, delete one row and the matching column, and take the determinant of what is left.',
      working: out.steps,
    };
  },
  extsort(r) {
    const buffers = pick(r, [3, 4, 5, 6, 8, 10, 11, 17, 21]);
    const pages = int(r, 10, 2000);
    const out = solveExtSort({ mode: 'file', buffers, pages, keys: [], perPage: 1 });
    const prompt = [`A file of ${pages} pages is sorted by external merge sort with ${buffers} buffer pages (pass 0 makes sorted runs of ${buffers} pages; each later pass merges ${buffers - 1} runs at a time).`];
    const kind = pick(r, ['runs', 'passes', 'io'] as const);
    if (kind === 'runs')
      return {
        prompt: [...prompt, 'How many sorted runs does pass 0 produce?'],
        ask: 'Runs after pass 0',
        kind: 'number',
        value: out.passes[0]!.runs,
        tolerance: 0,
        answer: String(out.passes[0]!.runs),
        hint: 'Pass 0 sorts B pages at a time: runs = ⌈N / B⌉.',
        working: [out.steps[0]!],
      };
    if (kind === 'passes')
      return {
        prompt: [...prompt, 'How many passes does the whole sort take, pass 0 included?'],
        ask: 'Passes',
        kind: 'number',
        value: out.passCount,
        tolerance: 0,
        answer: String(out.passCount),
        hint: 'Passes = 1 + ⌈log_(B−1) ⌈N / B⌉⌉: keep dividing the number of runs by B − 1, rounding up, until one run is left.',
        working: out.steps.slice(0, -2),
      };
    return {
      prompt: [...prompt, 'What is the total cost in page I/Os (every pass reads and writes every page)?'],
      ask: 'Page I/Os',
      kind: 'number',
      value: out.io,
      tolerance: 0,
      answer: String(out.io),
      hint: 'Find the number of passes, then cost = 2 × N × passes.',
      working: out.steps.slice(0, -1),
    };
  },
  mreg(r) {
    const n = int(r, 5, 6);
    let p = parseMreg('1', '1', '1', '');
    let x1: number[] = [];
    let x2: number[] = [];
    let y: number[] = [];
    while (!p.values) {
      const [c0, c1, c2] = [int(r, -5, 10), int(r, 1, 4), pick(r, [-3, -2, -1, 1, 2, 3])];
      x1 = Array.from({ length: n }, () => int(r, 1, 10));
      x2 = Array.from({ length: n }, () => int(r, 0, 8));
      y = x1.map((a, i) => c0 + c1 * a + c2 * x2[i]! + int(r, -2, 2));
      p = parseMreg(x1.join(' '), x2.join(' '), y.join(' '), `${int(r, 2, 9)} ${int(r, 1, 6)}`);
    }
    const out = solveMreg(p.values!);
    const at = p.values!.at!;
    const prompt = [`Fit y = b₀ + b₁x₁ + b₂x₂ by least squares to x₁: ${x1.join(', ')}; x₂: ${x2.join(', ')}; y: ${y.join(', ')}.`];
    const kind = pick(r, ['b1', 'b2', 'b0', 'pred'] as const);
    const value = kind === 'b1' ? out.b1 : kind === 'b2' ? out.b2 : kind === 'b0' ? out.b0 : out.predicted!;
    const ask = kind === 'b1' ? 'b₁' : kind === 'b2' ? 'b₂' : kind === 'b0' ? 'b₀' : 'Predicted y';
    const question = kind === 'pred' ? `What does the fitted equation predict at x₁ = ${at[0]}, x₂ = ${at[1]}?` : `What is ${ask}?`;
    return {
      prompt: [...prompt, question],
      ask,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.002),
      answer: String(Number(value.toPrecision(4))),
      hint: 'Use the centred sums: b₁ = (S₁y·S₂₂ − S₂y·S₁₂) / D and b₂ = (S₂y·S₁₁ − S₁y·S₁₂) / D with D = S₁₁S₂₂ − S₁₂², then b₀ = ȳ − b₁x̄₁ − b₂x̄₂.',
      working: kind === 'pred' ? out.steps : out.steps.slice(0, 4),
    };
  },
  mealymoore(r) {
    const toMoore = pick(r, [true, true, false]);
    const n = int(r, 2, 4);
    const names = ['A', 'B', 'C', 'D'].slice(0, n);
    const table = names
      .map((q) => (toMoore ? `${q}: ${['0', '1'].map((a) => `${a}>${pick(r, names)}/${int(r, 0, 1)}`).join(' ')}` : `${q}/${int(r, 0, 1)}: ${['0', '1'].map((a) => `${a}>${pick(r, names)}`).join(' ')}`))
      .join('\n');
    const test = Array.from({ length: int(r, 4, 6) }, () => String(int(r, 0, 1))).join('');
    const out = solveMealyMoore(parseMealyMoore(toMoore ? 'toMoore' : 'toMealy', table, test).values!);
    const lines = table.split('\n');
    if (toMoore && pick(r, [true, false]))
      return {
        prompt: ['A Mealy machine (state: input>next/output; A starts):', ...lines, 'It is converted to a Moore machine by splitting each state into one copy per different output on the transitions entering it.'],
        ask: 'Number of states of the Moore machine',
        kind: 'number',
        value: out.moore.states.length,
        tolerance: 0,
        answer: String(out.moore.states.length),
        hint: 'For each state, list the outputs on the arrows that enter it: one distinct output keeps one state, two distinct outputs make two copies. A state nobody enters stays one state.',
        working: out.steps,
      };
    const prompt = toMoore
      ? ['A Mealy machine (state: input>next/output; A starts):', ...lines, `What does it output on the input ${test}?`]
      : ['A Moore machine (state/output: input>next; A starts):', ...lines, `After converting it to a Mealy machine, what does the Mealy machine output on the input ${test}?`];
    return {
      prompt,
      ask: `The ${test.length} output symbols, written together`,
      kind: 'text',
      answer: out.mealyOutput,
      hint: toMoore ? 'Follow the transitions from A; each transition prints its own output, so n inputs give n outputs.' : 'Each Mealy transition prints the output of the state it enters, so the answer is the Moore output without its first symbol.',
      working: out.steps,
    };
  },
  quadform(r) {
    const n = pick(r, [2, 2, 3]);
    const v = ['x', 'y', 'z'].slice(0, n);
    let p = parseQuadForm('');
    let text = '';
    while (!p.values) {
      const parts: string[] = [];
      if (pick(r, [true, false, false])) {
        // (ax + by [+ cz])², times ±k: a semidefinite form of rank 1.
        const c = v.map(() => int(r, -2, 2));
        const k = pick(r, [-2, -1, 1, 2]);
        for (let i = 0; i < n; i++) for (let j = i; j < n; j++) parts.push(`${k * c[i]! * c[j]! * (i === j ? 1 : 2)}${v[i]}${i === j ? '²' : v[j]}`);
      } else for (let i = 0; i < n; i++) for (let j = i; j < n; j++) parts.push(`${i === j ? int(r, -6, 8) : 2 * int(r, -3, 3)}${v[i]}${i === j ? '²' : v[j]}`);
      text = parts.filter((t) => !/^0/.test(t)).join(' + ').replace(/\+ -/g, '− ').replace(/^-/, '−');
      p = parseQuadForm(text);
    }
    const out = solveQuadForm(p.values!);
    const prompt = [`Q = ${out.steps[0]!.slice(4, out.steps[0]!.indexOf(' = XᵀAX'))}.`];
    const kind = pick(r, ['nature', 'nature', 'lmax', 'rank', 'signature'] as const);
    if (kind === 'nature')
      return {
        prompt: [...prompt, 'What is the nature of this quadratic form?'],
        ask: 'Positive definite, negative definite, positive semidefinite, negative semidefinite or indefinite',
        kind: 'text',
        answer: out.nature,
        hint: 'Find the eigenvalues of the symmetric matrix A and look only at their signs: do they all have the same sign, and is any of them 0?',
        working: out.steps,
      };
    if (kind === 'lmax')
      return {
        prompt: [...prompt, 'What is the largest eigenvalue of its symmetric matrix A?'],
        ask: 'Largest eigenvalue',
        kind: 'number',
        value: out.eigen[0]!,
        tolerance: Math.max(0.01, Math.abs(out.eigen[0]!) * 0.002),
        answer: showQf(out.eigen[0]!).replace('−', '-'),
        hint: 'Write A with the square coefficients on the diagonal and half of each product coefficient off it, then solve |A − λI| = 0.',
        working: out.steps.slice(0, 2),
      };
    return {
      prompt: [...prompt, kind === 'rank' ? 'What is the rank of the form?' : 'What is the signature of the form (positive eigenvalues minus negative ones)?'],
      ask: kind === 'rank' ? 'Rank' : 'Signature',
      kind: 'number',
      value: kind === 'rank' ? out.rank : out.signature,
      tolerance: 0,
      answer: String(kind === 'rank' ? out.rank : out.signature),
      hint: 'Rank = number of nonzero eigenvalues; signature = (number positive) − (number negative).',
      working: out.steps.slice(0, 4),
    };
  },
  forktree(r) {
    const shape = pick(r, ['straight', 'loop', 'logic', 'ifelse'] as const);
    let code: string;
    if (shape === 'straight') {
      const a = int(r, 1, 3);
      const b = int(r, 0, 2);
      code = `${'fork();\n'.repeat(a)}printf("hello\\n");\n${'fork();\n'.repeat(b)}printf("bye\\n");`;
    } else if (shape === 'loop') code = `for (i = 0; i < ${int(r, 2, 4)}; i++) {\n  fork();\n  printf("hello\\n");\n}`;
    else if (shape === 'logic') code = `${pick(r, ['fork() && fork() || fork();', 'fork() || fork() && fork();', 'fork() && fork() && fork();', 'fork() || fork() || fork();', '(fork() || fork()) && fork();', 'fork() && (fork() || fork());'])}\nprintf("hello\\n");`;
    else code = `if (fork() == 0) {\n  fork();\n  printf("hello\\n");\n} else {\n  ${pick(r, ['printf("hello\\n");', 'fork();\n  printf("hello\\n");', 'exit(0);'])}\n}\nprintf("hello\\n");`;
    const out = solveForkTree(parseForkTree(code).values!);
    const hello = out.printCounts.find((x) => x.text === 'hello')?.count ?? 0;
    const askProcs = pick(r, [true, false]);
    return {
      prompt: ['A program runs as one process (fork() returns 0 in the child and the child\'s pid in the parent; output is not buffered):', ...code.split('\n'), askProcs ? 'How many processes are there in all, the original included?' : 'How many times is "hello" printed?'],
      ask: askProcs ? 'Processes' : 'Times "hello" is printed',
      kind: 'number',
      value: askProcs ? out.processes.length : hello,
      tolerance: 0,
      answer: String(askProcs ? out.processes.length : hello),
      hint: 'Draw the process tree: each fork() doubles the processes that reach it. With && and ||, a process whose fork() returned 0 (the child) skips the rest of an &&, and a parent (non-zero) skips the rest of an ||.',
      working: out.steps,
    };
  },
  clutch(r) {
    const type = pick(r, ['single', 'multi', 'cone'] as const);
    const dOut = type === 'cone' ? pick(r, [300, 320, 350] as const) : pick(r, [200, 250, 300, 350, 400] as const);
    const dIn = type === 'cone' ? dOut - pick(r, [40, 50, 60] as const) : pick(r, [100, 120, 150, 180] as const);
    const n = type === 'single' ? 2 : type === 'multi' ? pick(r, [4, 6, 8] as const) : 1;
    const alpha = type === 'cone' ? pick(r, [10, 12.5, 15, 20] as const) : 90;
    const w = pick(r, [1000, 1500, 2000, 3000, 4000, 5000] as const);
    const mu = pick(r, [0.25, 0.3, 0.35] as const);
    const rpm = pick(r, [750, 1000, 1440, 2000] as const);
    const out = solveClutch({ dOut, dIn, w, mu, n, alpha, rpm });
    const ask = pick(r, ['tw', 'tu', 'pmax', 'power'] as const);
    const raw = ask === 'tw' ? out.wear.torque : ask === 'tu' ? out.pressure.torque : ask === 'pmax' ? out.wear.pMax : out.wear.power;
    const value = Number(raw.toPrecision(4));
    const desc =
      type === 'single'
        ? `A single plate clutch with both sides working has a friction lining of ${dOut} mm outer and ${dIn} mm inner diameter.`
        : type === 'multi'
          ? `A multi-plate clutch has ${n} pairs of contact surfaces, each ${dOut} mm outer and ${dIn} mm inner diameter.`
          : `A cone clutch has a semi-cone angle of ${alpha}° and a friction face from ${dIn} mm to ${dOut} mm diameter.`;
    return {
      prompt: [desc, `The axial force is ${w} N, μ = ${mu} and it runs at ${rpm} rpm.`],
      ask: ask === 'tw' ? 'Torque under uniform wear (N·m)' : ask === 'tu' ? 'Torque under uniform pressure (N·m)' : ask === 'pmax' ? 'Largest pressure under uniform wear (N/mm²)' : 'Power under uniform wear (kW)',
      kind: 'number',
      value,
      tolerance: Math.max(ask === 'pmax' ? 0.0005 : 0.05, Math.abs(value) * 0.005),
      answer: showClutch(value),
      hint:
        ask === 'tu'
          ? 'Rf = (2/3)(R³ − r³)/(R² − r²); T = nμW·Rf (÷ sin α for a cone).'
          : ask === 'pmax'
            ? 'C = W/2π(R − r); the largest pressure is at the inner radius, C/r.'
            : ask === 'power'
              ? 'T = nμW(R + r)/2 (÷ sin α for a cone), then P = 2πNT/60.'
              : 'Rf = (R + r)/2; T = nμW·Rf (÷ sin α for a cone).',
      working: ask === 'tu' ? [out.lines[1]!, out.lines[2]!] : ask === 'pmax' ? [out.lines[3]!] : ask === 'power' ? [out.lines[4]!, out.lines[5]!] : [out.lines[4]!],
    };
  },
  pagerank(r) {
    const pages = ['A', 'B', 'C', 'D'].slice(0, pick(r, [3, 3, 4] as const));
    const n = pages.length;
    let links: [number, number][] = [];
    while (!links.length) {
      links = [];
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b && r() < 0.45) links.push([a, b]);
    }
    // Every page appears in at least one link, so N is what the question says.
    for (let p = 0; p < n; p++) if (!links.some(([a, b]) => a === p || b === p)) links.push([p, (p + 1) % n]);
    const d = pick(r, [0.5, 0.8, 0.85] as const);
    const out = solvePageRank({ pages, links, d });
    const top = out.order[0]!;
    const tie = Math.abs(out.ranks[top]! - out.ranks[out.order[1]!]!) < 1e-6;
    const what = pick(r, tie ? (['first', 'final'] as const) : (['first', 'final', 'top'] as const));
    const page = int(r, 0, n - 1);
    const linkText = links.map(([a, b]) => `${pages[a]}→${pages[b]}`).join(', ');
    const prompt = [`A web of ${n} pages has the links ${linkText}.`, `Use PR(p) = (1 − d)/N + d × Σ PR(q)/L(q) with d = ${d}, starting every page at 1/${n}. A page with no links out shares its rank equally with all pages.`];
    if (what === 'top') {
      return {
        prompt,
        ask: 'Which page has the highest final PageRank?',
        kind: 'text',
        answer: pages[top]!,
        hint: 'Pages with many links in from pages that link to few others collect the most rank; iterate until the ranks stop changing.',
        working: [out.lines[3]!, out.lines[5]!],
      };
    }
    const value = Number((what === 'first' ? out.steps[1]!.ranks[page]! : out.ranks[page]!).toPrecision(4));
    return {
      prompt,
      ask: what === 'first' ? `PageRank of ${pages[page]} after one iteration` : `Final PageRank of ${pages[page]}`,
      kind: 'number',
      value,
      tolerance: what === 'first' ? 0.0006 : 0.002,
      answer: showPageRank(value),
      hint: what === 'first' ? 'Add (1 − d)/N to d times the start rank 1/N divided by L(q) for every page q linking to it (and 1/N of each dangling page).' : 'Iterate the formula until the ranks stop changing, or solve the N linear equations PR = (1 − d)/N + d·M·PR.',
      working: what === 'first' ? [out.lines[3]!] : [out.lines[4]!, out.lines[5]!],
    };
  },
  contrv(r) {
    const shape = pick(r, [
      { coeffs: [0, 1], a: 0, b: pick(r, [1, 2, 4] as const) },
      { coeffs: [0, 0, 1], a: 0, b: pick(r, [1, 2, 3] as const) },
      { coeffs: [1, 1], a: 0, b: pick(r, [1, 2] as const) },
      { coeffs: [0, 2, -1], a: 0, b: 2 },
      { coeffs: [0, 1, -1], a: 0, b: 1 },
      { coeffs: [0, 0, 0, 1], a: 0, b: pick(r, [1, 2] as const) },
    ] as const);
    const coeffs = [...shape.coeffs];
    const { a, b } = shape;
    const c = a + ((b - a) * int(r, 0, 2)) / 4;
    const d = c + ((b - a) * int(r, 1, 2)) / 4;
    const out = solveContRv({ coeffs, a, b, c, d });
    const ask = pick(r, ['k', 'mean', 'var', 'prob'] as const);
    const raw = ask === 'k' ? out.k : ask === 'mean' ? out.mean : ask === 'var' ? out.variance : out.prob;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`A random variable X has density f(x) = k(${showContRvPoly(coeffs)}) for ${a} ≤ x ≤ ${b}, and 0 elsewhere.`],
      ask: ask === 'k' ? 'The constant k' : ask === 'mean' ? 'The mean E[X]' : ask === 'var' ? 'The variance Var(X)' : `P(${showContRv(c)} ≤ X ≤ ${showContRv(d)})`,
      kind: 'number',
      value,
      tolerance: Math.max(0.0005, Math.abs(value) * 0.005),
      answer: showContRv(value),
      hint: 'k makes the total area 1: k = 1/∫f. Then E[X] = ∫x·f dx, Var = ∫x²·f dx − (E[X])², and a probability is the area of f over the interval.',
      working: ask === 'k' ? [out.lines[0]!] : ask === 'mean' ? [out.lines[0]!, out.lines[2]!] : ask === 'var' ? [out.lines[0]!, out.lines[2]!, out.lines[3]!] : [out.lines[0]!, out.lines[4]!],
    };
  },
  merge3(r) {
    const keys = ['host', 'port', 'user', 'mode', 'level', 'cache'];
    const base = keys.map((k) => `${k} = ${int(r, 1, 9)}`);
    const side = (tag: number) =>
      base.map((line, i) => {
        const roll = r();
        return roll < 0.65 ? line : `${keys[i]} = ${tag * 10 + int(r, 0, 9)}`;
      });
    const ours = side(1);
    // Theirs sometimes repeats ours' change exactly, so identical edits appear too.
    const theirs = side(2).map((line, i) => (ours[i] !== base[i] && r() < 0.3 ? ours[i]! : line));
    const out = solveMerge3({ base, ours, theirs });
    const ask = pick(r, ['conflicts', 'lines'] as const);
    const value = ask === 'conflicts' ? out.conflicts : out.merged.length;
    return {
      prompt: [`Base:   ${base.join('; ')}`, `Ours:   ${ours.join('; ')}`, `Theirs: ${theirs.join('; ')}`, 'Merge line by line as Git does (each line is one line of the file).'],
      ask: ask === 'conflicts' ? 'How many conflicts does the three-way merge report?' : 'How many lines does the merged file have, counting the conflict marker lines?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'A line changed on one side only is taken from that side; changed the same way on both, it is taken once. Changes on both sides with no untouched line between them form one chunk, and if the two sides differ it is one conflict: <<<<<<< ours, its lines, =======, their lines, >>>>>>> theirs.',
      working: out.lines.slice(2),
    };
  },
  cpump(r) {
    const rpm = pick(r, [960, 1200, 1440, 1450] as const);
    const d2 = pick(r, [300, 350, 400, 500] as const);
    const d1 = d2 / 2;
    const b2 = pick(r, [15, 20, 25, 30] as const);
    const phi = pick(r, [20, 25, 30, 35, 40] as const);
    const q = pick(r, [20, 30, 40, 50] as const);
    const base = solveCpump({ rpm, d2, d1, b2, phi, q, hm: 1, eta0: 1 });
    const hm = Math.round(base.euler * pick(r, [0.6, 0.65, 0.7, 0.75] as const));
    const out = solveCpump({ rpm, d2, d1, b2, phi, q, hm, eta0: 60 });
    const ask = pick(r, ['vw2', 'euler', 'mano', 'nmin', 'ns'] as const);
    const raw = ask === 'vw2' ? out.vw2 : ask === 'euler' ? out.euler : ask === 'mano' ? out.etaMano : ask === 'nmin' ? out.nMin : out.ns;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [
        `A centrifugal pump impeller has outer diameter ${d2} mm, inner diameter ${d1} mm and outlet width ${b2} mm, with vanes at ${phi}° to the tangent at the outlet. It runs at ${rpm} rpm.`,
        `It delivers ${q} L/s against a manometric head of ${hm} m. Water enters radially; take g = 9.81 m/s² and neglect vane thickness.`,
      ],
      ask:
        ask === 'vw2'
          ? 'Whirl velocity at the outlet Vw2 (m/s)'
          : ask === 'euler'
            ? 'Euler head Vw2·u2/g (m)'
            : ask === 'mano'
              ? 'Manometric efficiency (%)'
              : ask === 'nmin'
                ? 'Least starting speed (rpm)'
                : 'Specific speed N√Q/Hm^(3/4), Q in m³/s',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, Math.abs(value) * 0.005),
      answer: showCpump(value),
      hint:
        ask === 'nmin'
          ? '(u2² − u1²)/2g = Hm with u = πDN/60; solve for N.'
          : ask === 'ns'
            ? 'Ns = N√Q/Hm^0.75 with N in rpm, Q in m³/s and Hm in m.'
            : 'u2 = πD2N/60, Vf2 = Q/(πD2·b2), Vw2 = u2 − Vf2/tan φ; Euler head = Vw2·u2/g and manometric efficiency = Hm ÷ Euler head.',
      working: ask === 'nmin' ? [out.lines[7]!] : ask === 'ns' ? [out.lines[8]!] : [out.lines[0]!, out.lines[1]!, out.lines[2]!, out.lines[4]!, out.lines[5]!],
    };
  },
  nyquist(r) {
    const type = pick(r, [0, 1, 1] as const);
    const ts = type === 0 ? [pick(r, [1, 2] as const), pick(r, [0.5, 1] as const), pick(r, [0.1, 0.2, 0.5] as const)] : [pick(r, [1, 2, 0.5] as const), pick(r, [0.1, 0.2, 0.25, 0.5] as const)];
    const k = pick(r, type === 0 ? ([2, 5, 10, 20, 40] as const) : ([0.5, 1, 2, 5, 10] as const));
    const out = solveNyquist({ k, type, ts });
    const ask = pick(r, ['cross', 'kcrit', 'wpc', 'z'] as const);
    const g = `G(s)H(s) = ${k}/(${type ? 's' : ''}${ts.map((t) => `(1 + ${t}s)`).join('')})`;
    const raw = ask === 'cross' ? -out.magPc! : ask === 'kcrit' ? out.kCrit! : ask === 'wpc' ? out.wpc! : out.z;
    const value = ask === 'z' ? raw : Number(raw.toPrecision(4));
    return {
      prompt: [`An open-loop transfer function ${g} has no poles in the right half-plane.`, 'Sketch its Nyquist plot for ω from 0 to ∞ and look where it crosses the negative real axis.'],
      ask:
        ask === 'cross'
          ? 'Where does the plot cross the negative real axis? (the real value, negative)'
          : ask === 'kcrit'
            ? 'The gain K at which the closed loop becomes marginally stable'
            : ask === 'wpc'
              ? 'Phase crossover frequency (rad/s)'
              : 'Number of closed-loop poles in the right half-plane (Z = N + P)',
      kind: 'number',
      value,
      tolerance: ask === 'z' ? 0 : Math.max(0.002, Math.abs(value) * 0.005),
      answer: showNyquist(value),
      hint:
        ask === 'z'
          ? 'If the crossing of the negative real axis lies left of −1, the plot encircles −1 twice clockwise: Z = N + P = 2. Otherwise N = 0.'
          : 'At the phase crossover Σ tan⁻¹(ωT) = 180° − 90°·type. The crossing is at −|G(jω)| there, and the critical gain is K/|G|.',
      working: [out.lines[2]!, out.lines[3]!, out.lines[5]!],
    };
  },
  nodal(r) {
    const r1 = pick(r, [2, 4, 5, 10] as const);
    const r2 = pick(r, [1, 2, 4, 5] as const);
    const r3 = pick(r, [2, 4, 8, 10] as const);
    const is = pick(r, [1, 2, 3, 5] as const);
    const useV = r() < 0.5;
    const e = pick(r, [6, 10, 12, 20] as const);
    const rs = pick(r, [1, 2, 5] as const);
    const rows = [`I 0 1 ${is}`, `R 1 0 ${r1}`, `R 1 2 ${r2}`, `R 2 0 ${r3}`, ...(useV ? [`V 2 0 ${e} ${rs}`] : [])];
    const out = solveNodal(parseNodal(rows.join('\n')).values!);
    const ask = pick(r, ['v1', 'v2', 'i2'] as const);
    const raw = ask === 'v1' ? out.volts[0]! : ask === 'v2' ? out.volts[1]! : out.branches[2]!.current;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [
        `Node 0 is the reference. A ${is} A current source feeds node 1. R1 = ${r1} Ω joins node 1 to node 0, R2 = ${r2} Ω joins nodes 1 and 2, and R3 = ${r3} Ω joins node 2 to node 0.`,
        useV ? `A ${e} V source with ${rs} Ω in series also connects node 2 to node 0, + towards node 2.` : 'Nothing else is connected.',
      ],
      ask: ask === 'v1' ? 'Node voltage V1 (V)' : ask === 'v2' ? 'Node voltage V2 (V)' : 'Current in R2 from node 1 to node 2 (A, negative if it flows the other way)',
      kind: 'number',
      value,
      tolerance: Math.max(0.005, Math.abs(value) * 0.005),
      answer: showNodal(value),
      hint: 'Write KCL at nodes 1 and 2 (current leaving through each resistor = source current entering), then solve the two equations. A source E with series R becomes a current E/R in parallel with R.',
      working: [out.lines[1]!, out.lines[2]!, out.lines[3]!, out.lines[4]!],
    };
  },
  fftiming(r) {
    const tcq = pick(r, [0.5, 1, 1.5, 2] as const);
    const tccq = pick(r, [0.2, 0.3, 0.5] as const);
    const tpd = pick(r, [2, 3, 4, 5, 6, 8] as const);
    const tcd = pick(r, [0.2, 0.5, 1] as const);
    const tsu = pick(r, [0.3, 0.5, 1] as const);
    const th = pick(r, [0.2, 0.4, 0.6, 1] as const);
    const skew = pick(r, [0, 0, 0.2, 0.5, 1, -0.5] as const);
    const period = pick(r, [5, 6, 8, 10] as const);
    const out = solveFfTiming({ tcq, tccq, tpd, tcd, tsu, th, skew, period });
    const ask = pick(r, ['tmin', 'fmax', 'setup', 'hold'] as const);
    const raw = ask === 'tmin' ? out.tMin : ask === 'fmax' ? out.fMax : ask === 'setup' ? out.setupSlack : out.holdSlack;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [
        `A register-to-register path: clock-to-Q delay ${tcq} ns (shortest ${tccq} ns), combinational logic ${tpd} ns longest and ${tcd} ns shortest.`,
        `The capturing flip-flop has setup time ${tsu} ns and hold time ${th} ns. Clock skew ${showFfTiming(skew)} ns (positive = the capturing clock arrives later); clock period ${period} ns.`,
      ],
      ask: ask === 'tmin' ? 'Least clock period Tmin (ns)' : ask === 'fmax' ? 'Highest clock frequency (MHz)' : ask === 'setup' ? `Setup slack at ${period} ns (ns, negative if violated)` : 'Hold slack (ns, negative if violated)',
      kind: 'number',
      value,
      tolerance: Math.max(0.005, Math.abs(value) * 0.005),
      answer: showFfTiming(value),
      hint:
        ask === 'hold'
          ? 'Hold slack = tccq + tcd − th − skew; it does not depend on the clock period.'
          : ask === 'setup'
            ? 'Setup slack = T − (tcq + tpd + tsu − skew).'
            : 'Tmin = tcq + tpd + tsu − skew; fmax = 1/Tmin (1/ns = 1000 MHz).',
      working: ask === 'hold' ? [out.lines[4]!] : ask === 'setup' ? [out.lines[1]!, out.lines[3]!] : [out.lines[1]!, out.lines[2]!],
    };
  },
  mvt(r) {
    // A parabola (c is the midpoint), x³ + qx on [0, b] (c = b/√3), or a Rolle cubic with roots 0, b and a third root.
    const kind = pick(r, ['parabola', 'cubic', 'rolle'] as const);
    let coeffs: number[];
    let a: number;
    let b: number;
    if (kind === 'parabola') {
      coeffs = [int(r, -5, 5), int(r, -6, 6), pick(r, [-3, -2, -1, 1, 2, 3] as const)];
      a = int(r, -4, 2);
      b = a + int(r, 1, 5);
    } else if (kind === 'cubic') {
      coeffs = [int(r, -5, 5), int(r, -4, 4), 0, 1];
      a = 0;
      b = int(r, 1, 4);
    } else {
      // f = x(x − b)(x − k) = x³ − (b + k)x² + bk·x on [0, b], so f(0) = f(b) = 0.
      b = int(r, 2, 5);
      const k = pick(r, [-2, -1, b + 1, b + 2] as const);
      coeffs = [0, b * k, -(b + k), 1];
      a = 0;
    }
    const out = solveMvt({ coeffs, a, b });
    const ask = out.rolle || out.cs.length !== 1 || r() < 0.6 ? 'c' : 'slope';
    // With two points (a Rolle cubic) ask for the smaller one.
    const value = Number((ask === 'c' ? out.cs[0]! : out.slope).toPrecision(4));
    return {
      prompt: [`f(x) = ${showMvtPoly(coeffs)} on [${showContRv(a)}, ${showContRv(b)}].`],
      ask: ask === 'slope' ? 'The slope of the chord, (f(b) − f(a))/(b − a)' : out.cs.length > 1 ? 'The smaller value of c in (a, b) given by the mean value theorem' : 'The value of c in (a, b) given by the mean value theorem',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.003),
      answer: showContRv(value),
      hint: 'Find the chord slope (f(b) − f(a))/(b − a) (zero when f(a) = f(b): Rolle), then solve f′(c) = that slope and keep the c strictly between a and b.',
      working: out.lines,
    };
  },
  switching(r) {
    const input = {
      messageKB: pick(r, [4, 5, 8, 10, 12, 20] as const),
      rateMbps: pick(r, [1, 2, 4, 8] as const),
      links: int(r, 2, 5),
      propMs: pick(r, [0, 1, 2, 5] as const),
      payload: pick(r, [500, 1000, 2000] as const),
      header: pick(r, [0, 20, 40] as const),
      setupMs: pick(r, [10, 20, 50, 100] as const),
    };
    const out = solveSwitching(input);
    const ask = pick(r, ['packet', 'packet', 'circuit', 'message'] as const);
    const value = Number(out[ask].toPrecision(4));
    return {
      prompt: [
        `A ${input.messageKB} kB message (1 kB = 1000 bytes) crosses ${input.links} links of ${input.rateMbps} Mbps, each with a propagation delay of ${input.propMs} ms.`,
        `Packets carry ${input.payload} bytes of data plus a ${input.header}-byte header (message switching adds one header too). A circuit takes ${input.setupMs} ms to set up. Ignore queueing and processing.`,
      ],
      ask: ask === 'packet' ? 'Time in ms to deliver the message by packet switching' : ask === 'circuit' ? 'Time in ms to deliver the message by circuit switching' : 'Time in ms to deliver the message by message switching',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.003),
      answer: showSwitching(value),
      hint: 'Circuit: setup + L/R + n·d. Message: n·(L + h)/R + n·d. Packet: (k + n − 1)·tₚ + n·d with tₚ the time of one packet with its header (if the last packet is short, (k + n − 2)·tₚ + tₗ + n·d).',
      working: out.lines,
    };
  },
  fdequiv(r) {
    // F over ABCDE, and G built from dependencies of which some follow from F and some may not.
    const attrs = ['A', 'B', 'C', 'D', 'E'];
    const randFd = (): Fd => {
      const lhs = attrs.filter(() => r() < 0.3);
      if (!lhs.length) lhs.push(pick(r, attrs));
      // All five letters on the left would leave nothing for the right.
      if (lhs.length === attrs.length) lhs.pop();
      const rest = attrs.filter((a) => !lhs.includes(a));
      return { lhs, rhs: [pick(r, rest)] };
    };
    const f = Array.from({ length: int(r, 3, 4) }, randFd);
    // About half of G follows from F: X → a with a in X⁺ under F.
    const g: Fd[] = [];
    const seen = new Set<string>();
    const size = int(r, 3, 4);
    for (let tries = 0; g.length < size && tries < 40; tries++) {
      let fd = randFd();
      if (r() < 0.5) {
        const plus = closure(fd.lhs, f, attrs).result.filter((a) => !fd.lhs.includes(a));
        if (plus.length) fd = { lhs: fd.lhs, rhs: [pick(r, plus)] };
      }
      const key = showFd(fd, attrs);
      if (seen.has(key)) continue;
      seen.add(key);
      g.push(fd);
    }
    const out = solveFdEquiv({ attrs, f, g });
    const gRows = out.rows.filter((x) => x.from === 'G');
    const value = gRows.filter((x) => !x.implied).length;
    return {
      prompt: [`Relation R(A, B, C, D, E).`, `F = { ${f.map((d) => showFd(d, attrs)).join(', ')} }`, `G = { ${g.map((d) => showFd(d, attrs)).join(', ')} }`],
      ask: 'How many dependencies of G are NOT implied by F?',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'For each X → Y in G, compute X⁺ using only the dependencies of F; X → Y follows from F exactly when Y ⊆ X⁺.',
      working: gRows.map((x) => x.note),
    };
  },
  havel(r) {
    // Half the time the degrees of a random graph (graphic); otherwise random degrees with an even total.
    const n = int(r, 5, 7);
    let degrees: number[];
    if (r() < 0.5) {
      degrees = new Array<number>(n).fill(0);
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++)
          if (r() < 0.45) {
            degrees[i]!++;
            degrees[j]!++;
          }
    } else {
      degrees = Array.from({ length: n }, () => int(r, 1, n - 1));
      if (degrees.reduce((a, b) => a + b, 0) % 2) degrees[0] = degrees[0]! === n - 1 ? degrees[0]! - 1 : degrees[0]! + 1;
    }
    degrees.sort((a, b) => b - a);
    const out = solveHavel({ degrees });
    return {
      prompt: [`Degree sequence: ${degrees.join(', ')}.`],
      ask: 'Is it graphic, the degrees of some simple graph? Type yes or no',
      kind: 'text',
      answer: out.graphic ? 'yes' : 'no',
      hint: 'Havel–Hakimi: remove the largest degree d and subtract 1 from the next d largest; re-sort and repeat. It is graphic exactly when you reach all zeros without a negative degree or running out of vertices.',
      working: out.reason && !out.steps.length ? [out.reason] : out.steps.map((s) => s.note),
    };
  },
  ambiguity(r) {
    const kind = pick(r, ['expr', 'ss', 'layered', 'aS'] as const);
    let text: string;
    let w: string;
    if (kind === 'expr' || kind === 'layered') {
      const ops = Array.from({ length: int(r, 2, 3) }, () => pick(r, ['+', '*'] as const));
      w = ['id', ...ops.flatMap((o) => [o, 'id'])].join(' ');
      text = kind === 'expr' ? 'E -> E + E | E * E | id' : 'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id';
    } else if (kind === 'ss') {
      text = 'S -> S S | a';
      w = Array.from({ length: int(r, 3, 5) }, () => 'a').join(' ');
    } else {
      text = 'S -> a S | S a | a';
      w = Array.from({ length: int(r, 2, 4) }, () => 'a').join(' ');
    }
    const p = parseAmbiguity(text, w).values!;
    const out = solveAmbiguity(p);
    return {
      prompt: ['Grammar:', ...text.split('\n'), `String: ${w}`],
      ask: 'Number of distinct parse trees for the string',
      kind: 'number',
      value: out.count,
      tolerance: 0,
      answer: String(out.count),
      hint: 'Count the ways to split the string at the top production, multiply the counts of the parts and add over the splits (the same as counting leftmost derivations). More than one tree means the grammar is ambiguous.',
      working: [out.answer, ...(out.leftmost[0] ? [`One leftmost derivation: ${out.leftmost[0].map((f) => f.join(' ')).join(' ⇒ ')}`] : [])],
    };
  },
  bitpair(r) {
    const bits = pick(r, [6, 8] as const);
    const lim = 2 ** (bits - 1);
    const m = int(r, -lim + 1, lim - 1) || 5;
    const q = int(r, -lim, lim - 1) || -3;
    const out = solveBitPair({ m, q, bits });
    const ask = pick(r, ['digit', 'digit', 'nonzero', 'pp'] as const);
    const k = int(r, 0, bits / 2 - 1);
    const value = ask === 'digit' ? out.rows[k]!.digit : ask === 'pp' ? out.rows[k]!.value : out.nonzero;
    return {
      prompt: [`Multiply M = ${showBitPair(m)} by Q = ${showBitPair(q)} with bit-pair (radix-4 Booth) recoding, ${bits}-bit two's complement.`, `Q = ${out.qBits}. Digits are numbered from 0 at the least significant pair.`],
      ask: ask === 'digit' ? `Recoded digit ${k} (from bits q${2 * k + 1} q${2 * k} q${2 * k - 1 < 0 ? '₋₁' : 2 * k - 1})` : ask === 'pp' ? `Value of partial product ${k} in decimal (digit × M × 4^${k})` : 'Number of nonzero partial products',
      kind: 'number',
      value,
      tolerance: 0,
      answer: showBitPair(value),
      hint: 'Append q₋₁ = 0, take overlapping groups (q₂ᵢ₊₁, q₂ᵢ, q₂ᵢ₋₁) from the right, and each digit is −2·q₂ᵢ₊₁ + q₂ᵢ + q₂ᵢ₋₁. Partial product i is digit × M shifted 2i places.',
      working: out.rows.map((x) => x.note),
    };
  },
  rbtree(r) {
    const keys: number[] = [];
    const size = int(r, 5, 7);
    while (keys.length < size) {
      const k = int(r, 1, 60);
      if (!keys.includes(k)) keys.push(k);
    }
    const out = solveRbTree({ keys });
    const ask = pick(r, ['root', 'rotations', 'reds'] as const);
    const root = out.steps.at(-1)!.tree!.key;
    const value = ask === 'root' ? root : ask === 'rotations' ? out.rotations : out.reds;
    return {
      prompt: [`Insert into an empty red–black tree, in this order: ${keys.join(', ')}.`],
      ask: ask === 'root' ? 'The key at the root at the end' : ask === 'rotations' ? 'Total number of rotations (a double rotation counts as 2)' : 'Number of red nodes at the end',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Insert each key as a red leaf. Red parent and red uncle: recolour and move up. Red parent and black uncle: rotate (twice for an inner child) and recolour. Finally colour the root black.',
      working: out.steps.map((s) => `${s.key}: ${s.note}`),
    };
  },
  balancing(r) {
    const masses = Array.from({ length: 3 }, () => ({ m: int(r, 2, 12), r: pick(r, [100, 120, 150, 200] as const), angle: pick(r, [0, 30, 45, 60, 90, 120, 150, 180, 210, 240, 270, 300] as const), l: 0 }));
    const rb = pick(r, [100, 150, 200] as const);
    const out = solveBalancing({ mode: 'one', masses, radii: [rb], planes: [], rpm: 0 });
    if (out.balance[0]!.mr < 1) masses[0]!.m += 3;
    const res = solveBalancing({ mode: 'one', masses, radii: [rb], planes: [], rpm: 0 });
    const askAngle = pick(r, [true, false] as const);
    const value = Number((askAngle ? res.balance[0]!.angle : res.balance[0]!.mass).toPrecision(4));
    return {
      prompt: ['Three masses rotate in one plane:', ...masses.map((q, i) => `Mass ${i + 1}: ${q.m} kg at ${q.r} mm, angle ${q.angle}°`), `The balancing mass is placed at ${rb} mm.`],
      ask: askAngle ? 'Angle of the balancing mass in degrees (0 to 360)' : 'The balancing mass in kg',
      kind: 'number',
      value,
      tolerance: askAngle ? 0.2 : Math.max(0.01, value * 0.003),
      answer: showBalancing(value),
      hint: 'Add the m·r vectors (horizontal Σ m·r·cos θ, vertical Σ m·r·sin θ). The balancing m·r is equal and opposite: its size is the length of the sum, at 180° from it; divide by the radius for the mass.',
      working: res.lines,
    };
  },
  magcircuit(r) {
    const l = int(r, 30, 80);
    const a = pick(r, [4, 5, 6, 8, 10] as const);
    const mur = pick(r, [500, 800, 1000, 1200, 1500, 2000] as const);
    const g = pick(r, [0.1, 0.15, 0.2, 0.25, 0.3] as const);
    const turns = pick(r, [200, 300, 400, 500, 600, 800, 1000] as const);
    const ask = pick(r, ['current', 'flux', 'rel'] as const);
    const phi = pick(r, [0.4, 0.5, 0.6, 0.8, 1] as const);
    const amps = pick(r, [0.5, 1, 1.5, 2, 2.5, 3] as const);
    const parts = [
      { name: 'iron', l, a, mur },
      { name: 'gap', l: g, a, mur: 1 },
    ];
    const out = solveMagCircuit({ parts, turns, mode: ask === 'flux' ? 'current' : 'flux', value: ask === 'flux' ? amps : phi });
    const value = Number((ask === 'current' ? out.current : ask === 'flux' ? out.flux * 1000 : out.rel).toPrecision(4));
    return {
      prompt: [
        `An iron ring has a mean length of ${l} cm, a cross-section of ${a} cm² and μr = ${mur}, with an air gap of ${g * 10} mm (same area, no fringing).`,
        ask === 'flux' ? `A coil of ${turns} turns carries ${amps} A.` : `A coil of ${turns} turns must produce a flux of ${phi} mWb.`,
      ],
      ask: ask === 'current' ? 'The coil current in A' : ask === 'flux' ? 'The flux in mWb' : 'The total reluctance in A·t/Wb',
      kind: 'number',
      value,
      tolerance: value * 0.005,
      answer: showMagCircuit(value),
      hint: 'S = l ÷ (μ₀ μr A) for each part with l in m and A in m² (μr = 1 for air); the parts add in series, and N I = Φ × ΣS.',
      working: out.lines,
    };
  },
  sevenseg(r) {
    const tails = { tail6: pick(r, [true, false] as const), tail7: pick(r, [true, false] as const), tail9: pick(r, [true, false] as const) };
    const style = `The decoder draws 6 ${tails.tail6 ? 'with' : 'without'} its top bar a, 7 ${tails.tail7 ? 'with' : 'without'} the side bar f, and 9 ${tails.tail9 ? 'with' : 'without'} the bottom bar d.`;
    const ask = pick(r, ['literals', 'literals', 'lit'] as const);
    if (ask === 'lit') {
      const d = int(r, 0, 9);
      const lit = sevenSegDigit(d, tails);
      return {
        prompt: ['A BCD to seven-segment decoder drives segments a (top), b, c (right, top to bottom), d (bottom), e, f (left, bottom to top) and g (middle).', style],
        ask: `How many segments are lit for the digit ${d}?`,
        kind: 'number',
        value: lit.length,
        tolerance: 0,
        answer: String(lit.length),
        hint: 'Picture the digit on the display and count the bars, remembering the tail choices for 6, 7 and 9.',
        working: [`${d} lights ${lit.join(' ')}: ${lit.length} segments.`],
      };
    }
    const activeLow = pick(r, [false, true] as const);
    const seg = pick(r, SEVENSEG_NAMES);
    const out = solveSevenSeg({ ...tails, activeLow, dontCares: true, code: 0 });
    const s = out.segs.find((x) => x.seg === seg)!;
    return {
      prompt: [`A BCD to seven-segment decoder for a ${activeLow ? 'common-anode display (active-low outputs: 0 lights a segment)' : 'common-cathode display (active-high outputs)'}. Codes 1010 to 1111 are don't-cares.`, style],
      ask: `How many literals are in the minimal sum of products for output ${seg}${activeLow ? "'" : ''}?`,
      kind: 'number',
      value: s.literals,
      tolerance: 0,
      answer: String(s.literals),
      hint: `List the digits where output ${seg}${activeLow ? "'" : ''} is 1 (${activeLow ? 'the segment is dark' : 'the segment is lit'}), add don't-cares 10 to 15, and minimise with a K-map: fewest terms, then fewest literals.`,
      working: [out.lines[SEVENSEG_NAMES.indexOf(seg)]!],
    };
  },
  softmax(r) {
    const n = pick(r, [3, 3, 4] as const);
    const logits = Array.from({ length: n }, () => int(r, -2, 4));
    if (new Set(logits).size === 1) logits[0] = logits[0]! + 1;
    const target = int(r, 1, n);
    const ask = pick(r, ['p', 'loss', 'grad'] as const);
    const k = ask === 'p' ? int(r, 1, n) : target;
    const out = solveSoftmax({ logits, target, temperature: 1 });
    const raw = ask === 'p' ? out.classes[k - 1]!.p : ask === 'loss' ? out.loss : out.classes[k - 1]!.grad;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`A classifier's output layer gives the logits ${logits.map((z) => showSoftmax(z)).join(', ')} for classes 1 to ${n}. Softmax turns them into probabilities (temperature 1).`, `The true class is ${target}.`],
      ask: ask === 'p' ? `The softmax probability of class ${k}` : ask === 'loss' ? 'The cross-entropy loss in nats (natural log)' : `The gradient of the loss with respect to the logit of class ${k}`,
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.005),
      answer: showSoftmax(value),
      hint: 'pᵢ = e^zᵢ ÷ Σ e^zⱼ (subtracting the largest logit first makes it easier). The loss is −ln p of the true class, and the gradient for each logit is pᵢ − yᵢ, with y = 1 only for the true class.',
      working: out.lines,
    };
  },
  xcorr(r) {
    const x = Array.from({ length: int(r, 3, 4) }, () => int(r, -2, 4));
    const y = Array.from({ length: int(r, 2, 3) }, () => int(r, -2, 3));
    if (!x.some(Boolean)) x[0] = 1;
    if (!y.some(Boolean)) y[0] = 1;
    const ask = pick(r, ['lag', 'lag', 'auto'] as const);
    const seq = (v: number[]) => `{${v.map((n) => showXcorr(n)).join(', ')}}`;
    if (ask === 'auto') {
      const out = solveXcorr({ x, y: x, mode: 'auto' });
      const l = int(r, 0, x.length - 1);
      const value = out.lags.find((g) => g.lag === l)!.value;
      return {
        prompt: [`x[n] = ${seq(x)}, starting at n = 0.`],
        ask: `The autocorrelation r_xx[${l}] = Σ x[n] x[n − ${l}]`,
        kind: 'number',
        value,
        tolerance: 0,
        answer: showXcorr(value),
        hint: l === 0 ? 'r_xx[0] is the energy: add the squares of the samples.' : `Slide a copy of x right by ${l} and add the products of the samples that overlap.`,
        working: [out.lines[1 + out.lags.findIndex((g) => g.lag === l)]!],
      };
    }
    const out = solveXcorr({ x, y, mode: 'cross' });
    const g = pick(r, out.lags);
    return {
      prompt: [`x[n] = ${seq(x)} and y[n] = ${seq(y)}, both starting at n = 0.`, 'Cross-correlation: r_xy[l] = Σ x[n] y[n − l].'],
      ask: `r_xy[${showXcorr(g.lag)}]`,
      kind: 'number',
      value: g.value,
      tolerance: 0,
      answer: showXcorr(g.value),
      hint: `Shift y ${g.lag >= 0 ? `right by ${g.lag}` : `left by ${-g.lag}`} sample${Math.abs(g.lag) === 1 ? '' : 's'} (y[n − l] sits under x[n]) and add the products where both have samples.`,
      working: [out.lines[1 + out.lags.indexOf(g)]!],
    };
  },
  ptlevels(r) {
    const vbits = pick(r, [32, 34, 36, 38, 40, 42, 44, 46, 48]);
    const d = pick(r, [10, 11, 12, 12, 13, 14]);
    const e = pick(r, [2, 2, 3]);
    const ask = pick(r, ['levels', 'outer', 'index', 'eat'] as const);
    let addr = '0';
    if (ask === 'index') addr = Array.from({ length: Math.ceil(vbits / 4) }, (_, i) => '0123456789abcdef'[i === 0 ? int(r, 1, 2 ** (vbits - 4 * Math.floor((vbits - 1) / 4)) - 1) : int(r, 0, 15)]).join('');
    const mem = pick(r, [50, 100, 120, 200]);
    const tlb = pick(r, [5, 10, 20]);
    const hit = pick(r, [80, 90, 95, 98]);
    const out = solvePtLevels({ vbits, page: 2 ** d, pte: 2 ** e, addr, mem, tlb, hit });
    const setup = `A ${vbits}-bit virtual address, ${ptBytes(2 ** d)} pages and ${2 ** e}-byte page-table entries; every page table must fit in one page.`;
    if (ask === 'levels' || ask === 'outer') {
      const value = ask === 'levels' ? out.levels : out.outerBits;
      return {
        prompt: [setup],
        ask: ask === 'levels' ? 'Number of levels of page tables' : 'Bits in the outermost (level 1) index',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: ask === 'levels' ? 'Page-number bits = address bits − offset bits; each level indexes log₂(page size ÷ entry size) bits. Divide and round up.' : 'Inner levels each take log₂(page size ÷ entry size) bits; the outer level gets whatever is left of the page number.',
        working: out.lines.slice(0, 4),
      };
    }
    if (ask === 'index') {
      const k = int(r, 1, out.levels);
      const f = out.fields[k - 1]!;
      return {
        prompt: [setup, `Virtual address 0x${addr.toUpperCase()}.`],
        ask: `Level ${k} index (decimal)`,
        kind: 'number',
        value: Number(f.value),
        tolerance: 0,
        answer: f.value,
        hint: `Write the address in binary and split it ${out.fields.map((x) => x.bits).join(' + ')} bits from the most significant end; level ${k} is field ${k}.`,
        working: [out.lines[3]!, out.lines[6]!],
      };
    }
    return {
      prompt: [setup, `A memory access takes ${mem} ns, the TLB is searched in ${tlb} ns, and ${hit}% of references hit in the TLB.`],
      ask: 'Effective access time (ns)',
      kind: 'number',
      value: out.eat,
      tolerance: 0.051,
      answer: String(Math.round(out.eat * 100) / 100),
      hint: 'Find the number of levels first. A TLB miss reads one entry per level and then the data, so it costs (levels + 1) memory accesses after the TLB search.',
      working: [out.lines[2]!, out.lines[7]!, out.lines[8]!],
    };
  },
  bplus(r) {
    const order = pick(r, [3, 4, 4, 5]);
    const keys: number[] = [];
    const count = int(r, 6, 10);
    while (keys.length < count) {
      const k = int(r, 1, 99);
      if (!keys.includes(k)) keys.push(k);
    }
    const out = solveBPlus({ keys, order, bias: 'left' });
    const ask = pick(r, ['height', 'leaves', 'splits', 'root'] as const);
    const value = ask === 'height' ? out.height : ask === 'leaves' ? out.leaves : ask === 'splits' ? out.leafSplits + out.internalSplits : out.levels[0]![0]![0]!;
    return {
      prompt: [`Insert ${keys.join(', ')} in this order into an empty B+ tree of order ${order} (at most ${order - 1} keys per node).`, `A split leaf keeps ⌈${order}/2⌉ = ${Math.ceil(order / 2)} keys on the left and copies the first key of the right leaf up; a split internal node keeps ${Math.ceil((order - 1) / 2)} key${Math.ceil((order - 1) / 2) === 1 ? '' : 's'} on the left and moves the next one up.`],
      ask: ask === 'height' ? 'Height of the tree (levels, counting the leaves)' : ask === 'leaves' ? 'Number of leaves' : ask === 'splits' ? 'Number of node splits in all' : 'First key in the root',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Insert one key at a time into the right leaf. When a node has more keys than allowed, split it: a leaf copies a key up, an internal node moves one up. A split root makes a new root.',
      working: out.lines.slice(1),
    };
  },
  codedist(r) {
    const n = int(r, 5, 7);
    const set = new Set<string>(['0'.repeat(n)]);
    const size = int(r, 3, 4);
    while (set.size < size) set.add(Array.from({ length: n }, () => String(int(r, 0, 1))).join(''));
    const words = [...set];
    const out = solveCodeDist({ words, received: '' });
    const ask = pick(r, ['dmin', 'detect', 'correct', 'pair'] as const);
    const p = pick(r, out.pairs);
    const value = ask === 'dmin' ? out.dmin : ask === 'detect' ? out.detect : ask === 'correct' ? out.correct : p.distance;
    return {
      prompt: [`A block code has the ${words.length} codewords ${words.join(', ')}.`],
      ask: ask === 'dmin' ? 'Minimum Hamming distance d_min' : ask === 'detect' ? 'Largest number of bit errors it is sure to detect' : ask === 'correct' ? 'Largest number of bit errors it is sure to correct' : `Hamming distance between ${words[p.a]} and ${words[p.b]}`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: ask === 'pair' ? 'XOR the two words and count the 1s.' : 'Find the distance of every pair; the smallest is d_min. It detects d_min − 1 errors and corrects ⌊(d_min − 1)/2⌋.',
      working: ask === 'pair' ? [`${words[p.a]} XOR ${words[p.b]} = ${p.xor}: ${p.distance} ones`] : out.lines.slice(1, 4),
    };
  },
  metacentre(r) {
    const kind = pick(r, ['block', 'block', 'cylinder', 'test'] as const);
    if (kind === 'test') {
      const W = pick(r, [5000, 8000, 12000, 15000, 20000] as const);
      const w = pick(r, [50, 80, 100, 150, 200] as const);
      const x = pick(r, [4, 5, 6, 8] as const);
      const angle = pick(r, [2, 3, 4, 5, 6] as const);
      const out = solveMetacentre({ kind, a: W, b: w, c: x, sb: 0, sl: 0, kg: null, angle });
      const value = Number(out.gm.toPrecision(4));
      return {
        prompt: [`A ship of total weight ${W} kN is tilted ${angle}° when a load of ${w} kN is moved ${x} m across the deck.`],
        ask: 'Metacentric height GM in metres',
        kind: 'number',
        value,
        tolerance: Math.max(0.002, Math.abs(value) * 0.005),
        answer: String(value),
        hint: 'The upsetting moment w x equals the righting moment W GM tan θ.',
        working: out.lines.slice(0, 3),
      };
    }
    const a = pick(r, kind === 'block' ? ([0.8, 1, 1.2, 1.5, 2, 3] as const) : ([0.5, 0.8, 1, 1.2, 2] as const));
    const b = kind === 'block' ? Number((a * pick(r, [1.5, 2, 3, 4] as const)).toPrecision(4)) : 0;
    const c = pick(r, [0.4, 0.5, 0.6, 0.8, 1, 1.2] as const);
    const sb = pick(r, [0.5, 0.6, 0.7, 0.8] as const);
    const sl = pick(r, [1, 1, 1.025] as const);
    const out = solveMetacentre({ kind, a, b, c, sb, sl, kg: null, angle: 5 });
    const askBm = pick(r, [false, false, true] as const);
    const value = Number((askBm ? out.bm : out.gm).toPrecision(4));
    return {
      prompt: [
        kind === 'block'
          ? `A uniform block ${b} m long, ${a} m wide and ${c} m high, of specific gravity ${sb}, floats in a liquid of specific gravity ${sl}.`
          : `A uniform solid cylinder ${a} m in diameter and ${c} m high, of specific gravity ${sb}, floats upright in a liquid of specific gravity ${sl}.`,
        kind === 'block' ? 'It tilts about its long axis.' : 'It tilts about a diameter.',
      ],
      ask: askBm ? 'Metacentric radius BM in metres' : 'Metacentric height GM in metres (negative if unstable)',
      kind: 'number',
      value,
      tolerance: Math.max(0.001, Math.abs(value) * 0.005),
      answer: String(value),
      hint: askBm ? 'Draft d = H S_body ÷ S_liquid; BM = I ÷ V with I of the waterplane about the tilt axis.' : 'GM = KB + BM − KG with KB = d/2, BM = I ÷ V and KG = H/2.',
      working: askBm ? out.lines.slice(0, 4) : out.lines.slice(0, 6),
    };
  },
  betagamma(r) {
    const kind = pick(r, ['gamma', 'beta', 'wallis', 'wallis'] as const);
    const a = kind === 'gamma' ? pick(r, [1.5, 2.5, 3.5, 4.5, 5.5, -0.5, -1.5, 4, 6] as const) : kind === 'beta' ? pick(r, [1, 2, 3, 4, 1.5, 2.5] as const) : int(r, 1, 7);
    const b = kind === 'gamma' ? 0 : kind === 'beta' ? pick(r, [1, 2, 3, 0.5, 1.5] as const) : int(r, 0, 6);
    const out = solveBetaGamma({ kind, a, b });
    const value = Number(out.value.toPrecision(4));
    const text = (x: number) => String(x).replace('-', '−');
    return {
      prompt: [
        kind === 'gamma'
          ? `Use Γ(x + 1) = x Γ(x) and Γ(½) = √π.`
          : kind === 'beta'
            ? `Use B(m, n) = Γ(m) Γ(n) ÷ Γ(m + n) and Γ(½) = √π.`
            : `Use Wallis' formula (or the beta function).`,
      ],
      ask: kind === 'gamma' ? `Value of Γ(${text(a)})` : kind === 'beta' ? `Value of B(${a}, ${b})` : `Value of ∫ from 0 to π/2 of sin^${a}θ cos^${b}θ dθ`,
      kind: 'number',
      value,
      tolerance: Math.abs(value) * 0.005,
      answer: String(value),
      hint: kind === 'gamma' ? 'Step the argument down (or up, for a negative x) to ½ or 1.' : kind === 'beta' ? 'Γ(n) = (n − 1)! for a whole n.' : 'Products of every other number below p − 1, q − 1 and p + q; times π/2 only when p and q are both even.',
      working: out.lines,
    };
  },
  catalan(r) {
    const kind = pick(r, ['value', 'trees', 'polygon', 'product', 'bad'] as const);
    const n = kind === 'value' ? int(r, 3, 9) : kind === 'trees' ? int(r, 3, 8) : kind === 'polygon' ? int(r, 3, 8) : kind === 'product' ? int(r, 3, 7) : int(r, 3, 7);
    const out = solveCatalan({ kind: 'count', n, word: '' });
    const value = Number(kind === 'bad' ? binomBig(2 * n, n + 1) : out.value);
    const prompt =
      kind === 'value'
        ? [`Cₙ = C(2n, n) ÷ (n + 1).`]
        : kind === 'trees'
          ? [`Binary trees are counted by shape: left and right children are different.`]
          : kind === 'polygon'
            ? [`A triangulation cuts a convex polygon into triangles with diagonals that do not cross.`]
            : kind === 'product'
              ? [`Bracketing means the order of multiplication: (ab)c and a(bc) are different.`]
              : [`A string is balanced when no prefix has more ) than (.`];
    const ask =
      kind === 'value'
        ? `Value of the Catalan number C${'₀₁₂₃₄₅₆₇₈₉'[n]}`
        : kind === 'trees'
          ? `Number of different binary trees with ${n} nodes`
          : kind === 'polygon'
            ? `Number of triangulations of a convex polygon with ${n + 2} sides`
            : kind === 'product'
              ? `Number of ways to fully bracket a product of ${n + 1} factors`
              : `Number of strings of ${n} ( and ${n} ) that are NOT balanced`;
    return {
      prompt,
      ask,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        kind === 'bad'
          ? 'Reflection principle: the bad strings number C(2n, n + 1).'
          : kind === 'polygon'
            ? 'A polygon with m sides has Cₘ₋₂ triangulations.'
            : kind === 'product'
              ? 'A product of k factors can be bracketed in Cₖ₋₁ ways.'
              : 'Cₙ = C(2n, n) ÷ (n + 1), or Cₙ = Σ CᵢCₙ₋₁₋ᵢ with C₀ = 1.',
      working: kind === 'bad' ? [out.lines[1]!] : out.lines.slice(0, 3),
    };
  },
  wallace(r) {
    const kind = pick(r, ['levels', 'levels', 'rows', 'array', 'bits'] as const);
    const n = kind === 'levels' ? pick(r, [6, 8, 10, 12, 16, 24, 32] as const) : int(r, 4, 8);
    const k = wallaceLevels(n);
    const value = kind === 'levels' ? k : kind === 'rows' ? 2 * Math.floor(n / 3) + (n % 3) : kind === 'array' ? n - 2 : n * n;
    return {
      prompt: [`An unsigned ${n} × ${n}-bit multiplier forms ${n} partial products and reduces them with carry-save (3:2) adders.`],
      ask:
        kind === 'levels'
          ? `Number of Wallace tree carry-save stages before the final adder`
          : kind === 'rows'
            ? `Number of rows left after the first Wallace stage`
            : kind === 'array'
              ? `Number of carry-save levels in a simple carry-save array multiplier`
              : `Number of AND gates that form the partial-product bits`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        kind === 'levels'
          ? 'k stages reduce at most 2, 3, 4, 6, 9, 13, 19, 28, 42, … rows to two.'
          : kind === 'rows'
            ? 'Each group of three rows becomes two (sum and carry); left-over rows pass down.'
            : kind === 'array'
              ? 'The array adds one more partial product at each level after the first three.'
              : 'One AND gate per bit of every partial product.',
      working:
        kind === 'levels'
          ? [`${k - 1} stages reduce at most ${wallaceCapacity(k - 1)} rows and ${k} stages at most ${wallaceCapacity(k)}, so ${n} rows need ${k}.`]
          : kind === 'rows'
            ? [`${Math.floor(n / 3)} groups of three give ${2 * Math.floor(n / 3)} rows, plus ${n % 3} passed down: ${value} rows.`]
            : kind === 'array'
              ? [`The first level adds three rows, then one more row per level: ${n} − 2 = ${n - 2} levels.`]
              : [`${n} partial products of ${n} bits: ${n} × ${n} = ${n * n} AND gates.`],
    };
  },
  apfd(r) {
    const n = int(r, 3, 5);
    const m = int(r, 4, 7);
    const finds: number[][] = Array.from({ length: n }, () => Array.from({ length: m }, (_, j) => j + 1).filter(() => r() < 0.4));
    for (let f = 1; f <= m; f++) if (!finds.some((s) => s.includes(f))) finds[int(r, 0, n - 1)]!.push(f);
    finds.forEach((s) => s.sort((a, b) => a - b));
    const table = finds.map((s, i) => `T${i + 1}: ${s.length ? s.map((f) => `F${f}`).join(', ') : 'none'}`).join('; ');
    const prompt = [`${n} tests and the faults F1 to F${m} each one finds: ${table}.`];
    if (r() < 0.6) {
      const order = finds.map((_, i) => i);
      for (let i = n - 1; i > 0; i--) {
        const j = int(r, 0, i);
        [order[i], order[j]] = [order[j]!, order[i]!];
      }
      const o = apfdOf(finds, m, order);
      const sum = o.tf.reduce((a, b) => a + b, 0);
      return {
        prompt: [...prompt, `The tests run in the order ${apfdOrderText(order)}. What is the APFD, in per cent?`],
        ask: 'APFD (%)',
        kind: 'number',
        value: o.apfd,
        tolerance: 0.5,
        answer: String(Number(o.apfd.toFixed(2))),
        hint: 'TF of a fault is the position of the first test that finds it. APFD = 1 − (sum of TF) ÷ (n·m) + 1 ÷ (2n).',
        working: [`TF = ${o.tf.join(', ')}, sum ${sum}.`, `APFD = 1 − ${sum} ÷ (${n} × ${m}) + 1 ÷ (2 × ${n}) = ${Number(o.apfd.toFixed(2))}%.`],
      };
    }
    const add = apfdAdditionalOrder(finds);
    return {
      prompt: [...prompt, 'Additional-coverage greedy picks, each time, the test that finds the most faults not yet found (ties: the lower test number). Which test does it run second? (Give its number.)'],
      ask: 'Second test (number)',
      kind: 'number',
      value: add[1]! + 1,
      tolerance: 0,
      answer: String(add[1]! + 1),
      hint: 'First take the test with the most faults. Then count, for every other test, only the faults the first one missed.',
      working: [`Additional greedy order: ${apfdOrderText(add)}.`],
    };
  },
  reachdef(r) {
    const extra = ['x = a + b\nif x > n goto 5\ny = x * 2\nx = y - 1\nz = x + y\nreturn z', 'k = 0\nt = 1\nt = t * 2\nk = k + 1\nif k < n goto 3\nreturn t', 'p = 1\nif a goto 5\np = 2\nq = p + 1\nq = q + p\nreturn q'];
    const code = pick(r, [...REACHDEF_EXAMPLES.map((e) => e.code), ...extra]);
    const res = solveReachDef(parseReachDef(code).values!);
    const lines = res.input.stmts;
    const numbered = lines.map((s) => `${s.line}: ${s.text}`).join('; ');
    const withDef = lines.filter((s) => s.def.length);
    const prompt = [`Three-address code, lines numbered from 1: ${numbered}.`, `The assignments are definitions d1, d2, … in line order (${res.defs.map((d) => `${d.id} at line ${d.line}`).join(', ')}).`];
    if (r() < 0.65) {
      const s = pick(r, lines.slice(1));
      const i = s.line - 1;
      return {
        prompt: [...prompt, `How many definitions reach the start of line ${s.line} (the size of IN[${s.line}])?`],
        ask: 'Definitions in IN',
        kind: 'number',
        value: res.in[i]!.length,
        tolerance: 0,
        answer: String(res.in[i]!.length),
        hint: 'IN[n] is the union of OUT over the lines that can run just before n; OUT = gen ∪ (IN − kill). Go round loops until nothing changes.',
        working: [`Predecessors of line ${s.line}: ${res.preds[i]!.join(', ') || 'none'}.`, `IN[${s.line}] = ${reachDefSet(res.in[i]!)}.`],
      };
    }
    const s = pick(r, withDef);
    const i = s.line - 1;
    return {
      prompt: [...prompt, `How many definitions does line ${s.line} kill?`],
      ask: 'Definitions killed',
      kind: 'number',
      value: res.kill[i]!.length,
      tolerance: 0,
      answer: String(res.kill[i]!.length),
      hint: 'A definition of x kills every other definition of x in the program, wherever it is.',
      working: [`Line ${s.line} defines ${s.def[0]}; kill = ${reachDefSet(res.kill[i]!)}.`],
    };
  },
  contab(r) {
    const rows = int(r, 2, 3);
    const cols = int(r, 2, 3);
    const table = Array.from({ length: rows }, () => Array.from({ length: cols }, () => int(r, 5, 40)));
    const res = solveContab({ table, alpha: 0.05, yates: false });
    const shown = table.map((row) => row.join(', ')).join('; ');
    const prompt = [`A ${rows} × ${cols} contingency table of counts (rows separated by semicolons): ${shown}.`];
    const kind = pick(r, ['chi', 'expected', 'df'] as const);
    if (kind === 'expected') {
      const i = int(r, 0, rows - 1);
      const j = int(r, 0, cols - 1);
      const e = res.expected[i]![j]!;
      return {
        prompt: [...prompt, `Under independence, what is the expected count in row ${i + 1}, column ${j + 1}?`],
        ask: 'Expected count',
        kind: 'number',
        value: e,
        tolerance: 0.01,
        answer: String(Number(e.toFixed(2))),
        hint: 'E = row total × column total ÷ grand total.',
        working: [`E = ${res.rowTotals[i]} × ${res.colTotals[j]} ÷ ${res.total} = ${Number(e.toFixed(4))}.`],
      };
    }
    if (kind === 'df')
      return {
        prompt: [...prompt, 'How many degrees of freedom does the chi-square test of independence have?'],
        ask: 'Degrees of freedom',
        kind: 'number',
        value: res.df,
        tolerance: 0,
        answer: String(res.df),
        hint: 'Degrees of freedom = (rows − 1) × (columns − 1).',
        working: [`(${rows} − 1) × (${cols} − 1) = ${res.df}.`],
      };
    return {
      prompt: [...prompt, 'What is the chi-square statistic for independence (no Yates correction)?'],
      ask: 'χ²',
      kind: 'number',
      value: res.chi,
      tolerance: Math.max(0.02, res.chi * 0.005),
      answer: String(Number(res.chi.toFixed(3))),
      hint: 'Find every expected count E = row total × column total ÷ N, then add (O − E)² ÷ E over all the cells.',
      working: res.steps.slice(1, 4),
    };
  },
  skiplist(r) {
    const set = new Set<number>();
    const n = int(r, 6, 10);
    while (set.size < n) set.add(int(r, 1, 60));
    const keys = [...set].sort((a, b) => a - b).map((key) => {
      let h = 1;
      while (h < 4 && r() < 0.5) h++;
      return { key, height: h };
    });
    const shown = keys.map((k) => `${k.key}:${k.height}`).join(' ');
    const prompt = [`A skip list holds these keys, each written key:height (the number of levels its tower reaches): ${shown}.`];
    if (pick(r, ['cmp', 'ptr'] as const) === 'ptr') {
      const res = solveSkipList({ keys, target: keys[0]!.key, newHeight: 1 });
      return {
        prompt: [...prompt, 'How many forward pointers do the nodes hold in total (not counting the head)?'],
        ask: 'Forward pointers',
        kind: 'number',
        value: res.pointers,
        tolerance: 0,
        answer: String(res.pointers),
        hint: 'A node of height h has one forward pointer on each of its h levels.',
        working: [`Add the heights: ${keys.map((k) => k.height).join(' + ')} = ${res.pointers}.`],
      };
    }
    const target = pick(r, [pick(r, keys).key, int(r, 1, 60)]);
    const res = solveSkipList({ keys, target, newHeight: 1 });
    return {
      prompt: [...prompt, `Search for ${target} from the head on the top level: move right while the next key is smaller, otherwise go down. How many comparisons with real keys does the search make (a NIL pointer is not a comparison)?`],
      ask: 'Key comparisons',
      kind: 'number',
      value: res.comparisons,
      tolerance: 0,
      answer: String(res.comparisons),
      hint: 'On each level, compare with the next key: smaller means move right, larger or equal means go down. Count every comparison down to level 1.',
      working: res.steps.map((s) => s.note),
    };
  },
  thickcyl(r) {
    const ri = pick(r, [50, 75, 100, 150, 200, 250]);
    const ro = ri + pick(r, [25, 50, 75, 100]);
    const p = int(r, 2, 12) * 5;
    const res = solveThickCyl({ ri, ro, pi: p, po: 0, allowable: null });
    const prompt = [`A thick cylinder has inner radius ${ri} mm and outer radius ${ro} mm, with an internal pressure of ${p} MPa and no external pressure.`];
    const kind = pick(r, ['inner', 'outer', 'design'] as const);
    if (kind === 'design') {
      const sigma = p + int(r, 2, 10) * 10;
      const need = ri * Math.sqrt((sigma + p) / (sigma - p));
      return {
        prompt: [`A thick cylinder of inner radius ${ri} mm carries an internal pressure of ${p} MPa.`, `What outer radius makes the largest hoop stress exactly ${sigma} MPa?`],
        ask: 'Outer radius (mm)',
        kind: 'number',
        value: need,
        tolerance: Math.max(0.05, need * 0.003),
        answer: showThick(need),
        hint: 'The largest hoop stress is at the bore: σ = p(ro² + ri²)/(ro² − ri²). Solve for ro: ro = ri·√((σ + p)/(σ − p)).',
        working: [`ro = ${ri} × √((${sigma} + ${p})/(${sigma} − ${p})) = ${showThick(need)} mm.`],
      };
    }
    const v = kind === 'inner' ? res.hoopInner : res.hoopOuter;
    return {
      prompt: [...prompt, `Using Lamé's equations, what is the hoop stress at the ${kind === 'inner' ? 'inner' : 'outer'} surface?`],
      ask: 'Hoop stress (MPa)',
      kind: 'number',
      value: v,
      tolerance: Math.max(0.02, Math.abs(v) * 0.003),
      answer: showThick(v),
      hint: 'Find A = p·ri²/(ro² − ri²) and B = p·ri²·ro²/(ro² − ri²); then σθ = A + B/r².',
      working: [`A = ${showThick(res.A)} MPa, B = ${showThick(res.B)} N.`, `σθ = A + B/${kind === 'inner' ? ri : ro}² = ${showThick(v)} MPa.`],
    };
  },
  jury(r) {
    const kind = pick(r, ['kmax', 'kmin', 'b0', 'blast'] as const);
    if (kind === 'kmax' || kind === 'kmin') {
      const p = pick(r, [-1.5, -1.2, -1, -0.8, -0.5, -0.2]);
      const q = pick(r, [0.2, 0.3, 0.4, 0.5, 0.6, 0.7]);
      const hi = 1 - p + q;
      const lo = -(1 + p + q);
      const v = kind === 'kmax' ? hi : lo;
      const shown = `z² + (K ${p < 0 ? '−' : '+'} ${Math.abs(p)})z + ${q}`;
      return {
        prompt: [`A sampled-data loop has the characteristic equation ${shown} = 0.`, `Using the Jury test, what is the ${kind === 'kmax' ? 'largest' : 'smallest'} value of K for which the loop is stable (the limit itself)?`],
        ask: kind === 'kmax' ? 'Upper limit of K' : 'Lower limit of K',
        kind: 'number',
        value: v,
        tolerance: 0.011,
        answer: showJury(v),
        hint: 'For z² + a₁z + a₀ the Jury conditions are P(1) = 1 + a₁ + a₀ > 0, P(−1) = 1 − a₁ + a₀ > 0 and |a₀| < 1. Put a₁ = K + p and solve each for K.',
        working: [`|a₀| = ${q} < 1 holds for every K.`, `P(1) = 1 + K ${p < 0 ? '−' : '+'} ${Math.abs(p)} + ${q} > 0 gives K > ${showJury(lo)}.`, `P(−1) = 1 − K ${p < 0 ? '+' : '−'} ${Math.abs(p)} + ${q} > 0 gives K < ${showJury(hi)}.`],
      };
    }
    const a2 = pick(r, [-1.5, -1.2, -0.9, -0.6, 0.3, 0.5]);
    const a1 = pick(r, [-0.4, -0.2, 0.1, 0.3, 0.5, 0.8]);
    const a0 = pick(r, [-0.5, -0.4, -0.3, -0.2, 0.2, 0.4, 0.6]);
    const res = solveJury({ coeffs: [1, a2, a1, a0] });
    const row = res.table[2]!.values;
    const v = Math.abs(kind === 'b0' ? row[0]! : row[2]!);
    return {
      prompt: [`P(z) = ${juryPoly([a0, a1, a2, 1])}.`, `In the Jury table, the third row is b₀, b₁, b₂ with bₖ = a₀·aₖ − a₃·a₃₋ₖ. What is ${kind === 'b0' ? '|b₀|' : '|b₂|'}?`],
      ask: kind === 'b0' ? '|b₀|' : '|b₂|',
      kind: 'number',
      value: v,
      tolerance: 0.0011,
      answer: showJury(v),
      hint: kind === 'b0' ? 'b₀ is the 2 × 2 determinant of a₀, a₃ over a₃, a₀: b₀ = a₀² − a₃².' : 'b₂ = a₀·a₂ − a₃·a₁: the determinant of the column a₀ over a₃ and the column a₂ over a₁.',
      working: [`a₀ = ${showJury(a0)}, a₁ = ${showJury(a1)}, a₂ = ${showJury(a2)}, a₃ = 1.`, kind === 'b0' ? `b₀ = ${showJury(a0)}² − 1² = ${showJury(row[0]!)}, so |b₀| = ${showJury(v)}.` : `b₂ = ${showJury(a0)} × ${showJury(a2)} − 1 × ${showJury(a1)} = ${showJury(row[2]!)}, so |b₂| = ${showJury(v)}.`, `The test needs |b₀| > |b₂|: ${res.conditions[3]!.ok ? 'it holds' : 'it fails'} here.`],
    };
  },
  blayer(r) {
    const kind = pick(r, ['delta', 'drag', 'xcrit'] as const);
    const fluids = [
      { name: 'air', nu: 15, rho: 1.2 },
      { name: 'water', nu: 1, rho: 1000 },
      { name: 'oil', nu: 50, rho: 900 },
    ] as const;
    // Oil would need unrealistic speeds to turn turbulent.
    const fluid = pick(r, kind === 'xcrit' ? fluids.slice(0, 2) : fluids);
    const length = pick(r, [0.5, 1, 1.5, 2]);
    const width = pick(r, [0.5, 1, 2]);
    // Laminar questions keep Re_L at or below 5 × 10⁵; the transition question goes above it.
    const reTarget = kind === 'xcrit' ? pick(r, [1e6, 2e6, 3e6, 4e6]) : pick(r, [5e4, 1e5, 2e5, 3e5, 4e5]);
    const u = Number(((reTarget * fluid.nu * 1e-6) / length).toPrecision(2));
    const res = solveBlayer({ u, length, width, nu: fluid.nu, rho: fluid.rho });
    const setup = `${fluid.name[0]!.toUpperCase()}${fluid.name.slice(1)} (ν = ${fluid.nu} × 10⁻⁶ m²/s, ρ = ${fluid.rho} kg/m³) flows at ${u} m/s along a smooth flat plate ${length} m long and ${width} m wide.`;
    if (kind === 'xcrit') {
      const v = res.xCrit!;
      return {
        prompt: [setup, 'Taking transition at Re = 5 × 10⁵, how far from the leading edge does the boundary layer turn turbulent?'],
        ask: 'Distance x_cr (m)',
        kind: 'number',
        value: v,
        tolerance: Math.max(0.0005, v * 0.005),
        answer: showBlayer(v),
        hint: 'Set Re_x = U·x/ν equal to 5 × 10⁵ and solve for x.',
        working: [`x_cr = 5 × 10⁵ × ν/U = 5 × 10⁵ × ${fluid.nu} × 10⁻⁶ / ${u} = ${showBlayer(v)} m.`],
      };
    }
    if (kind === 'delta') {
      const v = res.end.delta;
      return {
        prompt: [setup, 'The boundary layer stays laminar. How thick is it at the trailing edge (Blasius)?'],
        ask: 'Thickness δ (mm)',
        kind: 'number',
        value: v,
        tolerance: Math.max(0.01, v * 0.005),
        answer: showBlayer(v),
        hint: 'Find Re_L = U·L/ν, then δ = 5L/√Re_L. Give the answer in millimetres.',
        working: [`Re_L = ${u} × ${length} / (${fluid.nu} × 10⁻⁶) = ${showBlayer(res.reL)}.`, `δ = 5 × ${length} / √${showBlayer(res.reL)} = ${showBlayer(v)} mm.`],
      };
    }
    const v = res.drag;
    return {
      prompt: [setup, 'The boundary layer stays laminar. What is the skin-friction drag on one side of the plate?'],
      ask: 'Drag force (N)',
      kind: 'number',
      value: v,
      tolerance: Math.max(1e-5, v * 0.005),
      answer: showBlayer(v),
      hint: 'C_D = 1.328/√Re_L with Re_L = U·L/ν, then F = C_D × ½ρU² × (width × length).',
      working: [`Re_L = ${showBlayer(res.reL)}, C_D = 1.328/√Re_L = ${showBlayer(res.cd)}.`, `F = ${showBlayer(res.cd)} × ${showBlayer(res.q)} × ${showBlayer(width * length)} = ${showBlayer(v)} N.`],
    };
  },
  genetic(r) {
    const bits = 5;
    const used = new Set<number>();
    while (used.size < 4) used.add(int(r, 1, 31));
    const pop = [...used].map((x) => x.toString(2).padStart(bits, '0'));
    const kind = pick(r, ['prob', 'expected', 'child'] as const);
    const k = int(r, 0, 3);
    if (kind === 'child') {
      const a = pop[int(r, 0, 1)]!;
      const b = pop[int(r, 2, 3)]!;
      const site = int(r, 1, 4);
      const child = a.slice(0, site) + b.slice(site);
      return {
        prompt: [`Parents ${a} and ${b} are crossed over at site ${site} (single-point crossover after bit ${site}).`, 'What is the first child (the head of the first parent with the tail of the second)?'],
        ask: 'First child (bits)',
        kind: 'text',
        answer: child,
        hint: 'Keep the first site bits of the first parent, then copy the rest from the second parent.',
        working: [`${a.slice(0, site)} | ${a.slice(site)} and ${b.slice(0, site)} | ${b.slice(site)}`, `First child: ${a.slice(0, site)} + ${b.slice(site)} = ${child}.`],
      };
    }
    const res = solveGenetic({ population: pop, fitness: 'square', randoms: pop.map(() => 0), sites: [1, 1] });
    const row = res.rows[k]!;
    const v = kind === 'prob' ? row.p * 100 : row.expected;
    return {
      prompt: [`A genetic algorithm maximises f(x) = x² over 5-bit strings. The population is ${pop.join(', ')}.`, kind === 'prob' ? `With roulette-wheel selection, what is the probability (in %) of selecting ${pop[k]}?` : `What is the expected count of ${pop[k]} in the mating pool (fᵢ divided by the average fitness)?`],
      ask: kind === 'prob' ? 'Selection probability (%)' : 'Expected count',
      kind: 'number',
      value: v,
      tolerance: kind === 'prob' ? 0.06 : 0.006,
      answer: showGenetic(v),
      hint: 'Decode each string to x, square it, and add the fitness values. Probability = fᵢ/Σf; expected count = fᵢ/f̄ = n·fᵢ/Σf.',
      working: [`Fitness: ${pop.map((s) => `${s} → ${parseInt(s, 2)}² = ${gaFitness('square', s)}`).join(', ')}.`, `Σf = ${res.before.sum}, average ${showGenetic(res.before.avg)}.`, kind === 'prob' ? `p = ${row.f}/${res.before.sum} = ${showGenetic(v)}%.` : `Expected count = ${row.f}/${showGenetic(res.before.avg)} = ${showGenetic(v)}.`],
    };
  },
  priinv(r) {
    const protocol = pick(r, ['none', 'pip', 'pcp'] as const) as PriInvProtocol;
    const cs = int(r, 2, 4);
    const tasks = [
      { name: 'L', priority: 1, arrival: 0, script: `N${'R'.repeat(cs)}N` },
      { name: 'M', priority: 2, arrival: int(r, 2, 3), script: 'N'.repeat(int(r, 2, 4)) },
      { name: 'H', priority: 3, arrival: int(r, 2, 4), script: `N${'R'.repeat(int(r, 1, 2))}N` },
    ];
    const out = solvePriInv({ protocol, tasks });
    const h = out.tasks[2]!;
    const pname = PRIINV_PROTOCOLS.find((p) => p.id === protocol)!.name.toLowerCase();
    return {
      prompt: [
        `One processor, fixed priorities (bigger = more urgent), preemptive, ${protocol === 'none' ? 'with no protocol on the lock' : `with ${pname} on the lock`}. Each step takes one time unit: N is ordinary work, R is work while holding lock R (taken at the first R, released after the last).`,
        ...tasks.map((k) => `${k.name}: priority ${k.priority}, arrives at t = ${k.arrival}, steps ${k.script}.`),
      ],
      ask: 'Time at which H finishes',
      kind: 'number',
      value: h.finish,
      tolerance: 0,
      answer: String(h.finish),
      hint: protocol === 'none' ? 'When H waits for R, M can preempt L, so L cannot release the lock until M is done.' : protocol === 'pip' ? 'When H waits for R, L inherits priority 3 and finishes its critical section before M gets to run.' : 'L runs at the ceiling (priority 3) as soon as it locks R, so neither M nor H can preempt it until it unlocks.',
      working: out.slots.filter((x) => x.time < h.finish).map((x) => x.note).slice(-6),
    };
  },
  timer555(r) {
    const kind = pick(r, ['freq', 'duty', 'mono'] as const);
    const c = pick(r, [0.01, 0.1, 1, 10] as const);
    if (kind === 'mono') {
      const rr = pick(r, [10, 22, 47, 100, 220] as const);
      const out = solveTimer555({ mode: 'mono', r1: rr, r2: 0, c, vcc: 9 });
      const v = out.tHigh * 1e3;
      return {
        prompt: [`A 555 timer is wired as a monostable with R = ${rr} kΩ and C = ${c} µF.`, 'How long does the output stay high after one trigger?'],
        ask: 'Pulse width (ms)',
        kind: 'number',
        value: v,
        tolerance: Math.max(1e-4, v * 0.01),
        answer: String(Number(v.toPrecision(4))),
        hint: 'The pulse lasts while C charges from 0 to 2Vcc/3: T = RC ln 3 ≈ 1.1RC. kΩ × µF gives ms.',
        working: out.lines,
      };
    }
    const r1 = pick(r, [1, 2.2, 4.7, 10] as const);
    const r2 = pick(r, [4.7, 10, 22, 47] as const);
    const out = solveTimer555({ mode: 'astable', r1, r2, c, vcc: 9 });
    const v = kind === 'freq' ? out.freq : out.duty * 100;
    return {
      prompt: [`A 555 timer is wired as an astable with R1 = ${r1} kΩ, R2 = ${r2} kΩ and C = ${c} µF (no diode).`, kind === 'freq' ? 'What is its output frequency?' : 'What is its duty cycle (time high as a percentage of the period)?'],
      ask: kind === 'freq' ? 'Frequency (Hz)' : 'Duty cycle (%)',
      kind: 'number',
      value: v,
      tolerance: v * 0.01,
      answer: String(Number(v.toPrecision(4))),
      hint: kind === 'freq' ? 'High for 0.693(R1 + R2)C, low for 0.693 R2 C; f = 1/T = 1.44 / ((R1 + 2R2)C).' : 'Duty cycle = (R1 + R2) / (R1 + 2R2).',
      working: [...out.lines.slice(0, 4), `So f = ${showFreq555(out.freq)} and the period is ${showTime555(out.period)}.`],
    };
  },
  chebyshev(r) {
    const kind = pick(r, ['upper', 'lower', 'markov'] as const);
    const mean = pick(r, [20, 40, 50, 60, 80, 100] as const);
    const sd = pick(r, [2, 3, 4, 5, 6] as const);
    const c = sd * pick(r, [1.5, 2, 2.5, 3, 4] as const);
    const show = (x: number) => String(Number(x.toPrecision(4)));
    if (kind === 'markov') {
      const a = mean * pick(r, [2, 3, 4, 5] as const);
      const v = mean / a;
      return {
        prompt: [`The number of requests a server gets in a minute is never negative and has mean ${mean}. Nothing else is known about its distribution.`, `What upper bound does Markov’s inequality give for P(X ≥ ${a})?`],
        ask: 'Upper bound',
        kind: 'number',
        value: v,
        tolerance: 0.0005,
        answer: show(v),
        hint: 'Markov: P(X ≥ a) ≤ E[X]/a for X ≥ 0.',
        working: [`P(X ≥ ${a}) ≤ ${mean}/${a} = ${show(v)}.`],
      };
    }
    const v = kind === 'upper' ? (sd * sd) / (c * c) : 1 - (sd * sd) / (c * c);
    return {
      prompt: [`A random variable X has mean ${mean} and standard deviation ${sd}; its distribution is unknown.`, kind === 'upper' ? `What upper bound does Chebyshev’s inequality give for P(|X − ${mean}| ≥ ${c})?` : `What lower bound does Chebyshev’s inequality give for P(${mean - c} < X < ${mean + c})?`],
      ask: kind === 'upper' ? 'Upper bound' : 'Lower bound',
      kind: 'number',
      value: v,
      tolerance: 0.0005,
      answer: show(v),
      hint: 'Chebyshev: P(|X − μ| ≥ c) ≤ σ²/c², so P(|X − μ| < c) ≥ 1 − σ²/c².',
      working: [`σ²/c² = ${sd * sd}/${c * c} = ${show((sd * sd) / (c * c))}.`, kind === 'upper' ? `So P(|X − ${mean}| ≥ ${c}) ≤ ${show(v)}.` : `So P(|X − ${mean}| < ${c}) ≥ 1 − ${show((sd * sd) / (c * c))} = ${show(v)}.`],
    };
  },
  magcomp(r) {
    const kind = pick(r, ['decider', 'xcount', 'signed'] as const);
    const n = kind === 'signed' ? 4 : pick(r, [4, 6, 8] as const);
    const bits = () => Array.from({ length: n }, () => (r() < 0.5 ? '1' : '0')).join('');
    const a = bits();
    let b = bits();
    if (b === a) b = a.slice(0, -1) + (a.endsWith('1') ? '0' : '1');
    const out = solveMagComp({ a, b, signed: kind === 'signed' });
    if (kind === 'signed') {
      return {
        prompt: [`A 4-bit comparator compares two's-complement numbers A = ${a} and B = ${b}.`, 'What is its A > B output (1 or 0)?'],
        ask: 'A > B output',
        kind: 'number',
        value: out.g,
        tolerance: 0,
        answer: String(out.g),
        hint: 'In two’s complement a sign bit of 1 means negative. If the sign bits differ, the number with sign 0 is bigger; otherwise compare the rest as usual.',
        working: [`A = ${out.aValue}, B = ${out.bValue}.`, out.answer, `A > B = ${out.g}, A = B = ${out.e}, A < B = ${out.l}.`],
      };
    }
    const ones = out.x.filter((v) => v === 1).length;
    const value = kind === 'decider' ? out.decider : ones;
    return {
      prompt: [`A${n === 8 ? 'n' : ''} ${n}-bit magnitude comparator gets A = ${a} and B = ${b} (unsigned). Bits are numbered from 0 at the right.`, kind === 'decider' ? 'Which bit position decides the comparison?' : 'How many of the equality signals xᵢ = AᵢBᵢ + Aᵢ′Bᵢ′ are 1?'],
      ask: kind === 'decider' ? 'Deciding bit position' : 'Number of xᵢ equal to 1',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: kind === 'decider' ? 'Scan from the most significant bit (left). The first position where A and B differ decides.' : 'xᵢ is 1 exactly where the two bits agree (XNOR).',
      working: [`x from bit ${n - 1} down to 0: ${out.x.slice().reverse().join(' ')}.`, out.answer],
    };
  },
  genfunc(r) {
    const kind = pick(r, ['bounded', 'dice', 'coins'] as const);
    let factors: GenFactor[];
    let n: number;
    let prompt: string;
    if (kind === 'bounded') {
      const k = pick(r, [3, 4] as const);
      const lo = pick(r, [0, 1] as const);
      const hi = lo + int(r, 2, 4);
      n = int(r, k * lo + 2, k * hi - 2);
      factors = Array.from({ length: k }, () => ({ kind: 'range', lo, hi, step: 1 }));
      prompt = `How many integer solutions does ${Array.from({ length: k }, (_, i) => `x${'₁₂₃₄'[i]}`).join(' + ')} = ${n} have with ${lo} ≤ xᵢ ≤ ${hi} for every i?`;
    } else if (kind === 'dice') {
      const k = pick(r, [2, 3] as const);
      n = int(r, k + 1, 6 * k - 1);
      factors = Array.from({ length: k }, () => ({ kind: 'range', lo: 1, hi: 6, step: 1 }));
      prompt = `In how many ways (ordered) can ${k} distinguishable dice show a total of ${n}?`;
    } else {
      const coins = pick(r, [[1, 2, 5], [1, 2, 3], [2, 5, 10], [1, 5, 10]] as const);
      n = coins[2] === 10 ? 5 * int(r, 3, 6) : int(r, 6, 14);
      if (coins[0] === 2) n = 10 + 2 * int(r, 0, 6);
      factors = coins.map((c) => ({ kind: 'range', lo: 0, hi: null, step: c }));
      prompt = `Coins of ₹${coins.join(', ₹')} are available in any number. In how many ways can you pay exactly ₹${n} (the order of coins does not matter)?`;
    }
    const out = solveGenFunc({ factors, n });
    return {
      prompt: [prompt, 'Use a generating function: the answer is one coefficient of a product.'],
      ask: 'Number of ways',
      kind: 'number',
      value: out.count,
      tolerance: 0,
      answer: String(out.count),
      hint: kind === 'coins' ? 'Each coin c gives 1/(1 − xᶜ) = 1 + xᶜ + x²ᶜ + …; multiply them and read the coefficient of xⁿ.' : 'Each variable gives a factor with one term xᵛ for every allowed value v; multiply and read the coefficient of xⁿ.',
      working: [`Factors: ${out.factors.map((f) => `(${f.series})`).join(' × ')}.`, ...(out.ie ? [out.ie.text] : []), `Coefficient of ${genPow(n)}: ${out.count}.`],
    };
  },
  countinf(r) {
    const kind = pick(r, ['rounds', 'round1', 'final'] as const);
    if (kind === 'rounds') {
      const inf = pick(r, [6, 7, 8] as const);
      const out = solveCountInf({ links: [{ a: 'A', b: 'B', cost: 1 }, { a: 'B', b: 'C', cost: 1 }], change: { a: 'A', b: 'B', newCost: null }, dest: 'A', infinity: inf, method: 'plain' });
      return {
        prompt: [`Routers form a chain A–B–C with both links of cost 1, and RIP-style distance vector uses ${inf} as infinity (no split horizon). The routes to A have settled. Then the link A–B fails.`, 'All routers update together once per round. After how many rounds do the routes to A stop changing?'],
        ask: 'Number of rounds',
        kind: 'number',
        value: out.settleRounds,
        tolerance: 0,
        answer: String(out.settleRounds),
        hint: 'B now believes C’s old advertisement (2) and C believes B: their distances climb in turns until they reach infinity.',
        working: out.rounds.slice(1).map((x) => x.note),
      };
    }
    const x = int(r, 2, 5);
    const y = int(r, 1, 2);
    const z = int(r, 20, 40);
    const nc = int(r, 30, 60);
    const method = pick(r, ['plain', 'poison'] as const);
    const out = solveCountInf({ links: [{ a: 'A', b: 'B', cost: x }, { a: 'B', b: 'C', cost: y }, { a: 'A', b: 'C', cost: z }], change: { a: 'A', b: 'B', newCost: nc }, dest: 'A', infinity: 100, method });
    const setup = `Links: A–B cost ${x}, B–C cost ${y}, A–C cost ${z}. Distance-vector routes to A have settled${method === 'poison' ? ', using poisoned reverse' : ' (no split horizon or poisoning)'}. Then the cost of A–B rises to ${nc}.`;
    if (kind === 'round1') {
      const v = out.rounds[1]!.dist[out.nodes.indexOf('B')]!;
      return {
        prompt: [setup, 'Every router updates once per round from its neighbours’ last advertisements. What is B’s distance to A after the first round?'],
        ask: 'B’s distance after round 1',
        kind: 'number',
        value: v,
        tolerance: 0,
        answer: String(v),
        hint: method === 'poison' ? 'C routes to A through B, so with poisoned reverse C tells B its distance is infinity. B can only use the direct link.' : 'C still advertises its old distance to B. B compares the new direct cost with c(B, C) + C’s old distance.',
        working: [`Before: B = ${x} via A, C = ${x + y} via B.`, out.rounds[1]!.note],
      };
    }
    const v = out.rounds.at(-1)!.dist[out.nodes.indexOf('C')]!;
    return {
      prompt: [setup, 'When the routes have settled again, what is C’s distance to A?'],
      ask: 'C’s final distance to A',
      kind: 'number',
      value: v,
      tolerance: 0,
      answer: showCountInf(v, 100),
      hint: 'Distance vector ends on the true shortest paths of the new network, however slowly it gets there.',
      working: [`C direct: ${z}. C via B: ${y} + ${nc} = ${y + nc}.`, out.answer],
    };
  },
  occ(r) {
    const kind = pick(r, ['test', 'test3', 'count'] as const);
    const items = ['A', 'B', 'C'];
    const sub = (min: number) => {
      const xs = items.filter(() => r() < 0.4);
      return xs.length >= min ? xs : [pick(r, items)];
    };
    const show = (t: OccTxn) => `${t.name}: start ${t.start}, validation ${t.validation}, finish ${t.finish}, reads {${t.reads.join(', ')}}, writes {${t.writes.join(', ')}}`;
    if (kind !== 'count') {
      const rules = kind === 'test3' ? 'three' : 'two';
      // Aim for each outcome in turn; occTest decides the real answer.
      const target = pick(r, rules === 'three' ? ([0, 1, 2, 3] as const) : ([0, 1, 2] as const));
      const w1 = items.filter(() => r() < 0.4).slice(0, 2);
      if (!w1.length) w1.push(pick(r, items));
      const rest = items.filter((x) => !w1.includes(x));
      const from = (pool: string[]) => {
        const xs = pool.filter(() => r() < 0.6);
        return xs.length ? xs : [pick(r, pool)];
      };
      const v1 = int(r, 3, 6);
      const s1 = int(r, 0, 2);
      let f1 = v1 + int(r, 0, 2);
      let s2: number;
      let v2: number;
      let r2: string[];
      let w2: string[];
      if (target === 1) {
        s2 = f1 + int(r, 0, 2);
        v2 = s2 + int(r, 1, 3);
        r2 = from(items);
        w2 = from(items);
      } else if (target === 3) {
        f1 = v1 + int(r, 3, 6);
        v2 = v1 + int(r, 1, f1 - v1);
        s2 = int(r, 1, v2 - 1);
        r2 = from(rest);
        w2 = from(rest);
      } else {
        s2 = int(r, 1, f1 - 1);
        v2 = f1 + int(r, 1, 3);
        r2 = target === 2 ? from(rest) : [...new Set([pick(r, w1), ...from(items)])];
        w2 = from(items);
      }
      const t1: OccTxn = { name: 'T1', start: s1, validation: v1, finish: f1, reads: from(items), writes: w1 };
      const t2: OccTxn = { name: 'T2', start: s2, validation: v2, finish: v2 + int(r, 0, 3), reads: r2, writes: w2 };
      const c = occTest(t2, t1, rules);
      return {
        prompt: [`Validation-based (optimistic) concurrency control${rules === 'three' ? ' with all three tests (Kung–Robinson)' : ' as in Silberschatz (tests 1 and 2 only)'}. ${show(t1)}. ${show(t2)}. T1 has committed.`, 'Which test lets T2 validate against T1? Answer 1, 2' + (rules === 'three' ? ' or 3' : '') + ', or 0 if T2 must be rolled back.'],
        ask: 'Test number (0 if none)',
        kind: 'number',
        value: c.test,
        tolerance: 0,
        answer: String(c.test),
        hint: 'Test 1: T1 finished before T2 started. Test 2: T1 finished before T2 validated and T1 wrote nothing T2 read.' + (rules === 'three' ? ' Test 3: T1 is still writing, but writes nothing T2 reads or writes.' : ''),
        working: [c.text],
      };
    }
    const txns: OccTxn[] = [1, 2, 3].map((i) => {
      const v = 2 + 3 * i + int(r, 0, 1);
      return { name: `T${i}`, start: int(r, Math.max(0, v - 6), v - 1), validation: v, finish: v + int(r, 0, 4), reads: sub(1), writes: sub(1) };
    });
    const out = solveOcc({ txns, rules: 'two' });
    return {
      prompt: [`Validation-based (optimistic) concurrency control, Silberschatz rules (tests 1 and 2). ${txns.map(show).join('. ')}.`, 'How many of the three transactions commit? (A rolled-back transaction is ignored when later ones validate.)'],
      ask: 'Number that commit',
      kind: 'number',
      value: out.committed.length,
      tolerance: 0,
      answer: String(out.committed.length),
      hint: 'Validate in order of validation time. Check each transaction against the earlier ones that committed.',
      working: out.verdicts.map((v) => v.text),
    };
  },
  heateq(r) {
    const kind = pick(r, ['r', 'explicit', 'cn'] as const);
    if (kind === 'r') {
      const alpha = pick(r, [1, 2, 4, 0.5] as const);
      const h = pick(r, [0.1, 0.2, 0.25, 0.5] as const);
      const k = pick(r, [0.001, 0.005, 0.01, 0.02] as const);
      const v = (alpha * k) / (h * h);
      return {
        prompt: [`The heat equation u_t = ${alpha === 1 ? '' : alpha}u_xx is solved with step h = ${h} in x and k = ${k} in t.`, 'What is r = αk/h²? (The explicit scheme is stable only if r ≤ ½.)'],
        ask: 'r',
        kind: 'number',
        value: v,
        tolerance: 0.0005 * Math.max(1, v),
        answer: fmtHeatEq(v).replace(/−/g, '-'),
        hint: 'r = α × k / h².',
        working: [`r = ${alpha} × ${k} / ${h}² = ${fmtHeatEq(v)}.`, v <= 0.5 ? 'r ≤ ½: the explicit scheme is stable.' : 'r > ½: the explicit scheme is unstable; use a smaller k or Crank–Nicolson.'],
      };
    }
    const a = int(r, 0, 5) * 10;
    const b = int(r, 0, 5) * 10;
    const u = int(r, 1, 9) * 10;
    const rr = pick(r, kind === 'cn' ? ([0.5, 1, 2] as const) : ([0.5, 0.25, 0.4] as const));
    if (kind === 'explicit') {
      const v = rr * a + (1 - 2 * rr) * u + rr * b;
      return {
        prompt: [`Explicit (Schmidt) scheme with r = ${rr}. At one time level, three neighbouring nodes have u = ${a}, ${u}, ${b}.`, 'What is the middle node’s value one time step later?'],
        ask: 'u at the middle node, next step',
        kind: 'number',
        value: v,
        tolerance: 0.01,
        answer: fmtHeatEq(v).replace(/−/g, '-'),
        hint: rr === 0.5 ? 'With r = ½ (Bender–Schmidt) the new value is the average of the two neighbours.' : 'uᵢⁿ⁺¹ = r uᵢ₋₁ⁿ + (1 − 2r) uᵢⁿ + r uᵢ₊₁ⁿ.',
        working: [`${rr} × ${a} + ${fmtHeatEq(1 - 2 * rr)} × ${u} + ${rr} × ${b} = ${fmtHeatEq(v)}.`],
      };
    }
    // Crank–Nicolson with one inside node: (1 + r)u′ = (r/2)(a + b) + (1 − r)u + (r/2)(a + b).
    const v = (rr * (a + b) + (1 - rr) * u) / (1 + rr);
    return {
      prompt: [`Crank–Nicolson with r = ${rr} on a rod split into 2 intervals: the ends are held at ${a} and ${b}, and the middle node is ${u} now.`, 'What is the middle node’s value after one time step?'],
      ask: 'Middle value after one step',
      kind: 'number',
      value: v,
      tolerance: 0.01,
      answer: fmtHeatEq(v).replace(/−/g, '-'),
      hint: '−(r/2)uᵢ₋₁ⁿ⁺¹ + (1 + r)uᵢⁿ⁺¹ − (r/2)uᵢ₊₁ⁿ⁺¹ = (r/2)uᵢ₋₁ⁿ + (1 − r)uᵢⁿ + (r/2)uᵢ₊₁ⁿ, with the end values known at both levels.',
      working: [`(1 + ${rr})u′ = (${rr}/2)(${a} + ${b}) + (1 − ${rr}) × ${u} + (${rr}/2)(${a} + ${b}).`, `u′ = (${fmtHeatEq(rr * (a + b) + (1 - rr) * u)}) / ${1 + rr} = ${fmtHeatEq(v)}.`],
    };
  },
  availexpr(r) {
    const extra = ['x = a * b\ny = a * b\na = y + 1\nz = a * b\nreturn z', 'p = c + d\nif p > n goto 5\nc = 0\ngoto 6\nq = c + d\nr = c + d\nreturn r', 's = i * 4\nt = i * 4\ni = t + s\nif i < n goto 2\nreturn t'];
    const code = pick(r, [...AVAILEXPR_EXAMPLES.map((e) => e.code), ...extra]);
    const res = solveAvailExpr(parseAvailExpr(code).values!);
    const lines = res.input.stmts;
    const numbered = lines.map((s) => `${s.line}: ${s.text}`).join('; ');
    const prompt = [`Three-address code, lines numbered from 1: ${numbered}.`, `The expressions are ${res.exprs.map((e) => `${e.id} = ${e.text}`).join(', ')}.`];
    const t = r();
    if (t < 0.55) {
      const s = pick(r, lines.slice(1));
      const i = s.line - 1;
      return {
        prompt: [...prompt, `How many expressions are available at the start of line ${s.line} (the size of IN[${s.line}])?`],
        ask: 'Expressions in IN',
        kind: 'number',
        value: res.in[i]!.length,
        tolerance: 0,
        answer: String(res.in[i]!.length),
        hint: 'IN[n] is the intersection of OUT over every line that can run just before n (IN[1] is empty); OUT = gen ∪ (IN − kill). Start every OUT full and go round loops until nothing changes.',
        working: [`Predecessors of line ${s.line}: ${res.preds[i]!.join(', ') || 'none'}.`, `IN[${s.line}] = ${availExprSet(res.in[i]!)}.`],
      };
    }
    if (t < 0.8) {
      return {
        prompt: [...prompt, 'How many lines recompute an expression that is already available there (a global common subexpression)?'],
        ask: 'Redundant computations',
        kind: 'number',
        value: res.redundant.length,
        tolerance: 0,
        answer: String(res.redundant.length),
        hint: 'A line is redundant when the expression on its right side is in its own IN set: every path computed it and changed neither operand since.',
        working: [res.redundant.length ? `Redundant: ${res.redundant.map((x) => `${x.text} at line ${x.line}`).join(', ')}.` : 'No line recomputes an available expression.'],
      };
    }
    const s = pick(r, lines.filter((x) => x.def.length));
    const i = s.line - 1;
    return {
      prompt: [...prompt, `How many expressions does line ${s.line} kill?`],
      ask: 'Expressions killed',
      kind: 'number',
      value: res.kill[i]!.length,
      tolerance: 0,
      answer: String(res.kill[i]!.length),
      hint: 'Assigning x kills every expression in the program that uses x as an operand, including one the same line has just computed.',
      working: [`Line ${s.line} assigns ${s.def[0]}; kill[${s.line}] = ${availExprSet(res.kill[i]!)}.`],
    };
  },
  sttest(r) {
    const extra = [
      { machine: 'Off power On\nOn power Off\nOn heat Heating\nHeating done On\nHeating power Off', tests: 'power heat done power' },
      { machine: 'Draft submit Review\nReview approve Published\nReview reject Draft\nPublished archive Archived\nDraft delete Deleted', tests: 'submit reject submit approve' },
      { machine: 'Ready run Running\nRunning block Waiting\nWaiting wake Ready\nRunning preempt Ready\nRunning exit Done', tests: 'run block wake run exit' },
    ];
    const ex = pick(r, [...STTEST_EXAMPLES.map((e) => ({ machine: e.machine, tests: e.tests })), ...extra]);
    const first = ex.tests.split('\n')[0]!;
    const res = solveStTest(parseStTest(ex.machine, first).values!);
    const prompt = [`A state machine starts in ${res.start}. Its transitions are: ${res.input.transitions.map((t) => `${t.from} --${t.event}--> ${t.to}`).join('; ')}.`];
    const t = r();
    if (t < 0.35) {
      return {
        prompt: [...prompt, 'How many 1-switch items (pairs of consecutive transitions) does it have?'],
        ask: 'Transition pairs',
        kind: 'number',
        value: res.pairs.length,
        tolerance: 0,
        answer: String(res.pairs.length),
        hint: 'A pair is a transition into a state followed by one out of it. For each state multiply the transitions coming in by those going out, then add.',
        working: res.states.map((s) => {
          const tin = res.input.transitions.filter((x) => x.to === s).length;
          const tout = res.input.transitions.filter((x) => x.from === s).length;
          return `${s}: ${tin} in × ${tout} out = ${tin * tout}.`;
        }),
      };
    }
    if (t < 0.65) {
      return {
        prompt: [...prompt, 'How many state–event pairs have no transition (candidates for negative tests)?'],
        ask: 'Invalid pairs',
        kind: 'number',
        value: res.invalidPairs,
        tolerance: 0,
        answer: String(res.invalidPairs),
        hint: 'Make the state table: every state against every event. Count the cells with no next state.',
        working: [`${res.states.length} states × ${res.events.length} events = ${res.states.length * res.events.length} cells; ${res.input.transitions.length} hold a transition, so ${res.invalidPairs} are empty.`],
      };
    }
    const run = res.runs[0]!;
    return {
      prompt: [...prompt, `The test applies the events ${first.split(' ').join(', ')} from ${res.start}. How many different transitions does it cover?`],
      ask: 'Transitions covered',
      kind: 'number',
      value: res.coveredTransitions.length,
      tolerance: 0,
      answer: String(res.coveredTransitions.length),
      hint: 'Follow the events one at a time from the start state. Count each transition once, even if the test takes it twice.',
      working: [`States visited: ${run.states.join(' → ')}.`, `${res.coveredTransitions.length} different transitions out of ${res.input.transitions.length}.`],
    };
  },
  restable(r) {
    const stages = int(r, 2, 3);
    const cols = int(r, 4, 6);
    const rows = Array.from({ length: stages }, () => {
      const row = Array.from({ length: cols }, () => r() < 0.35);
      if (!row.some(Boolean)) row[int(r, 0, cols - 1)] = true;
      return row;
    });
    rows[0]![0] = true;
    const res = solveResTable({ rows, tasks: 4 });
    const table = rows.map((row, i) => `S${i + 1}: ${row.map((b) => (b ? 'X' : '.')).join(' ')}`);
    const prompt = [`A pipeline's reservation table (time slots 0 to ${cols - 1}, X = stage busy):`, ...table];
    if (res.m && r() < 0.5) {
      return {
        prompt,
        ask: 'Collision vector (Cm … C1)',
        kind: 'text',
        answer: res.vector,
        hint: 'In each row, every distance between two X marks is a forbidden latency. Bit Ci is 1 when latency i is forbidden; write the bits from the largest forbidden latency down to 1.',
        working: [`Forbidden latencies: ${res.forbidden.join(', ')}.`, `Largest is ${res.m}, so the vector has ${res.m} bits: ${res.vector}.`],
      };
    }
    const value = Math.round(res.mal * 100) / 100;
    return {
      prompt,
      ask: 'Minimum average latency (MAL)',
      kind: 'number',
      value,
      tolerance: 0.01,
      answer: r2(res.mal),
      hint: 'Find the forbidden latencies and the collision vector, draw the state diagram (shift right by the latency, OR with the collision vector), and take the cycle with the smallest average latency.',
      working: [
        res.m ? `Forbidden latencies ${res.forbidden.join(', ')}; collision vector ${res.vector}.` : 'No latency is forbidden.',
        `States: ${res.states.map((s) => resStateBits(s, res.m)).join(', ')}.`,
        `Greedy cycles: ${res.greedy.map((g) => `${g.text} averaging ${r2(g.average)}`).join('; ')}.`,
        `Best cycle ${res.best.text}: MAL = ${r2(res.mal)}.`,
      ],
    };
  },
  rabinkarp(r) {
    const q = pick(r, [7, 11, 13]);
    const m = pick(r, [2, 3]);
    const text = Array.from({ length: int(r, 9, 12) }, () => String(int(r, 0, 9))).join('');
    const at = int(r, 0, text.length - m);
    const pattern = r() < 0.7 ? text.slice(at, at + m) : Array.from({ length: m }, () => String(int(r, 0, 9))).join('');
    const res = solveRabinKarp({ text, pattern, base: 10, mod: q, coding: 'digits' });
    const prompt = [`Rabin–Karp with d = 10 and q = ${q} searches the text ${text} for the pattern ${pattern}.`];
    const kind = pick(r, ['p', 'roll', 'spurious'] as const);
    if (kind === 'p')
      return {
        prompt,
        ask: 'Hash of the pattern, p',
        kind: 'number',
        value: res.patternHash,
        tolerance: 0,
        answer: String(res.patternHash),
        hint: `Read the pattern as a ${m}-digit number and take it mod ${q}.`,
        working: [`${pattern} mod ${q} = ${res.patternHash}.`],
      };
    if (kind === 'roll') {
      const w = res.windows[1]!;
      return {
        prompt: [...prompt, `The window at shift 0 is ${res.windows[0]!.window}, with hash t0 = ${res.windows[0]!.hash}, and h = 10^${m - 1} mod ${q} = ${res.h}.`],
        ask: 'Hash t1 of the window at shift 1, by rolling',
        kind: 'number',
        value: w.hash,
        tolerance: 0,
        answer: String(w.hash),
        hint: 't(s + 1) = (d·(t(s) − T[s]·h) + T[s + m]) mod q: drop the leading digit, shift left one place, add the new digit, and keep the result between 0 and q − 1.',
        working: [w.formula + '.', `Check: ${w.window} mod ${q} = ${w.hash}.`],
      };
    }
    return {
      prompt,
      ask: 'Number of spurious hits',
      kind: 'number',
      value: res.spurious.length,
      tolerance: 0,
      answer: String(res.spurious.length),
      hint: `Find the hash of every ${m}-digit window mod ${q}. A spurious hit is a window whose hash equals the pattern's hash although its digits differ.`,
      working: [
        `p = ${pattern} mod ${q} = ${res.patternHash}.`,
        `Window hashes: ${res.windows.map((x) => `${x.window}→${x.hash}`).join(', ')}.`,
        res.spurious.length ? `Spurious hits at shift${res.spurious.length === 1 ? '' : 's'} ${res.spurious.join(', ')}.` : 'No window with the same hash differs from the pattern.',
      ],
    };
  },
  governor(r) {
    const l = pick(r, [200, 250, 300] as const);
    const m = pick(r, [2, 3, 4, 5, 6] as const);
    const M = m * pick(r, [2, 3, 4, 5] as const);
    const r1 = pick(r, [100, 120] as const);
    const r2 = r1 + pick(r, [30, 40, 50] as const);
    const out = solveGovernor({ l, m, M, F: 0, r1, r2 });
    const kind = pick(r, ['N1', 'N2', 'range', 'lift'] as const);
    const value = kind === 'N1' ? out.low.N : kind === 'N2' ? out.high.N : kind === 'range' ? out.range : out.lift;
    return {
      prompt: [`A Porter governor has equal arms, each ${l} mm long, all pivoted on the axis of rotation. Each ball has a mass of ${m} kg and the central load on the sleeve is ${M} kg. The ball radius is ${r1} mm when the governor begins to lift and ${r2} mm at its highest position. Take g = 9.81 m/s² and ignore friction.`, kind === 'N1' ? 'At what speed does the governor begin to lift, in rpm?' : kind === 'N2' ? 'What is the speed at the highest position, in rpm?' : kind === 'range' ? 'What is the range of speed, in rpm?' : 'How far does the sleeve lift between the two positions, in mm?'],
      ask: kind === 'N1' ? 'N1 (rpm)' : kind === 'N2' ? 'N2 (rpm)' : kind === 'range' ? 'N2 − N1 (rpm)' : 'lift (mm)',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, Math.abs(value) * 0.005),
      answer: fmtGovernor(value),
      hint:
        kind === 'lift'
          ? 'h = √(l² − r²) at each position. The sleeve hangs 2h below the top pivot, so it lifts by 2(h1 − h2).'
          : 'h = √(l² − r²), then ω² = g(m + M)/(m·h) with h in metres, and N = 60ω/(2π).',
      working: [`h1 = ${fmtGovernor(out.low.h)} mm, h2 = ${fmtGovernor(out.high.h)} mm.`, out.answer],
    };
  },
  cyclic(r) {
    const g = pick(r, ['1011', '1101'] as const);
    const msg = Array.from({ length: 4 }, () => String(int(r, 0, 1))).join('');
    const sent = solveCyclicCode({ n: 7, g, msg, received: '' });
    const kind = pick(r, ['codeword', 'parity', 'bit'] as const);
    const gText = sent.gText;
    if (kind === 'bit') {
      const flip = int(r, 0, 6);
      const recv = [...sent.codeword].map((ch, i) => (i === flip ? (ch === '1' ? '0' : '1') : ch)).join('');
      const out = solveCyclicCode({ n: 7, g, msg, received: recv });
      return {
        prompt: [`A (7, 4) cyclic code has generator g(x) = ${gText} (${g}). The word ${recv} is received, with at most one bit wrong.`],
        ask: 'Which bit is wrong, counted from the left (1 to 7)?',
        kind: 'number',
        value: out.flipBit,
        tolerance: 0,
        answer: String(out.flipBit),
        hint: 'Divide the received word by g(x) with XOR; the remainder is the syndrome. Find which single-bit error xⁱ mod g(x) gives the same syndrome.',
        working: [`Syndrome = ${out.syndrome}.`, out.answer],
      };
    }
    return {
      prompt: [`A (7, 4) cyclic code has generator g(x) = ${gText} (${g}). Encode the message ${msg} systematically: the message first, then the parity bits.`],
      ask: kind === 'codeword' ? 'The 7-bit codeword' : 'The 3 parity bits',
      kind: 'text',
      answer: kind === 'codeword' ? sent.codeword : sent.parity,
      hint: 'Append three 0s to the message (x³·m(x)), divide by g(x) with XOR, and use the 3-bit remainder as the parity.',
      working: [`x³·m(x) = ${sent.shifted}; remainder ${sent.parity}.`, sent.answer],
    };
  },
  boyermoore(r) {
    const alpha = pick(r, ['ABC', 'ACGT', 'ABCD'] as const);
    const m = int(r, 3, 5);
    const pattern = Array.from({ length: m }, () => pick(r, [...alpha])).join('');
    const text = Array.from({ length: int(r, 12, 16) }, () => pick(r, [...alpha])).join('');
    const kind = pick(r, ['bad', 'gs', 'count'] as const);
    if (kind === 'count') {
      const mode = pick(r, ['bad', 'horspool'] as const);
      const res = solveBoyerMoore({ text, pattern, mode });
      const name = mode === 'bad' ? 'Boyer–Moore with only the bad-character rule (shift 1 after a match)' : 'Horspool';
      return {
        prompt: [`${name} searches the text ${text} for the pattern ${pattern}, comparing from the right.`],
        ask: 'Number of alignments tried',
        kind: 'number',
        value: res.alignments.length,
        tolerance: 0,
        answer: String(res.alignments.length),
        hint: mode === 'bad' ? 'Compare right to left. At a mismatch at index j with text character c, shift by max(1, j − last[c]), where last[c] is −1 if c is not in the pattern.' : 'Compare right to left, then shift by m − 1 − (last place of the text character under the pattern\'s end, in the pattern without its last character), or m if it is not there.',
        working: res.alignments.map((a) => a.note),
      };
    }
    if (kind === 'gs') {
      const j = int(r, 0, m - 2);
      const res = solveBoyerMoore({ text: pattern, pattern, mode: 'full' });
      return {
        prompt: [`Boyer–Moore searches for the pattern ${pattern} (indexes 0 to ${m - 1}). A mismatch happens at pattern index ${j}, after the suffix ${pattern.slice(j + 1)} has matched.`],
        ask: 'Strong good-suffix shift',
        kind: 'number',
        value: res.goodSuffix[j],
        tolerance: 0,
        answer: String(res.goodSuffix[j]),
        hint: 'Slide the pattern right by the least k so that the matched suffix lines up with an equal copy (or a prefix that is also a suffix of it), and the character before that copy differs from the one that mismatched.',
        working: [`Good-suffix shifts for indexes 0 to ${m - 1}: ${res.goodSuffix.join(', ')}.`],
      };
    }
    const res = solveBoyerMoore({ text, pattern, mode: 'bad' });
    const a = res.alignments.find((x) => !x.match) ?? res.alignments[0]!;
    if (a.match)
      return {
        prompt: [`Boyer–Moore searches the text ${text} for the pattern ${pattern}, comparing from the right.`],
        ask: 'Shift of the first match',
        kind: 'number',
        value: a.shift,
        tolerance: 0,
        answer: String(a.shift),
        hint: 'Compare from the right at each alignment.',
        working: [a.note],
      };
    return {
      prompt: [`Boyer–Moore aligns the pattern ${pattern} with the text ${text} at shift ${a.shift} and compares from the right.`],
      ask: 'Bad-character shift at the first mismatch',
      kind: 'number',
      value: a.badShift!,
      tolerance: 0,
      answer: String(a.badShift),
      hint: 'Find the mismatch index j and the text character c there. Shift by max(1, j − last[c]), where last[c] is the last index of c in the pattern, or −1 if it is absent.',
      working: [`Last occurrences: ${res.lastTable.map((x) => `${x.ch} ${x.last}`).join(', ')}.`, a.note],
    };
  },
  poleplace(r) {
    const a0 = int(r, -3, 6);
    const a1 = int(r, -2, 5);
    const complex = r() < 0.5;
    const sgm = int(r, 1, 4);
    const w = int(r, 1, 4);
    const poles = complex
      ? [
          { re: -sgm, im: w },
          { re: -sgm, im: -w },
        ]
      : [
          { re: -int(r, 1, 5), im: 0 },
          { re: -int(r, 2, 8), im: 0 },
        ];
    const res = solvePolePlace({ A: [[0, 1], [-a0, -a1]], B: [0, 1], poles });
    const kind = pick(r, ['k1', 'k2'] as const);
    const value = kind === 'k1' ? res.K![0]! : res.K![1]!;
    const show = (v: number) => (v < 0 ? `−${-v}` : String(v));
    return {
      prompt: [`ẋ = Ax + Bu with A = [0 1; ${show(-a0)} ${show(-a1)}] and B = [0; 1]. State feedback u = −Kx, K = [k1 k2], must place the closed-loop poles at ${poles.map(polePlaceRootText).join(' and ')}.`],
      ask: kind === 'k1' ? 'k1' : 'k2',
      kind: 'number',
      value,
      tolerance: 0.001,
      answer: show(value),
      hint: 'A − BK = [0 1; −(a0 + k1) −(a1 + k2)], so det(sI − (A − BK)) = s² + (a1 + k2)s + (a0 + k1). Match it to the wanted polynomial (s − p1)(s − p2).',
      working: [`Open loop: s² + ${a1 >= 0 ? a1 : `(−${-a1})`}s + ${a0 >= 0 ? a0 : `(−${-a0})`}.`, ...res.steps.slice(2), res.answer],
    };
  },
  tankdrain(r) {
    const shape = pick(r, ['cylinder', 'cylinder', 'hemisphere'] as const);
    const size = shape === 'cylinder' ? pick(r, [1, 1.5, 2, 2.5, 3, 4] as const) : pick(r, [1, 1.5, 2, 2.5] as const);
    const d = pick(r, [2, 2.5, 3, 4, 5, 6, 8, 10] as const);
    const cd = pick(r, [0.6, 0.61, 0.62, 0.64] as const);
    const h1 = shape === 'cylinder' ? pick(r, [1, 1.5, 2, 2.5, 3, 4, 5] as const) : size;
    const h2 = shape === 'cylinder' ? pick(r, [0, 0, 0.25, 0.5] as const) : 0;
    const out = solveTankDrain({ shape, size, d, cd, h1, h2 });
    const value = Number(out.time.toPrecision(4));
    const tank = shape === 'cylinder' ? `A vertical cylindrical tank ${size} m in diameter holds water ${h1} m deep.` : `A hemispherical tank of radius ${size} m (flat face up) is full of water.`;
    return {
      prompt: [tank, `It drains through a ${d} cm diameter orifice in the bottom (C_d = ${cd}). Take g = 9.81 m/s².`],
      ask: h2 === 0 ? 'Time to empty the tank, in seconds' : `Time for the level to fall to ${h2} m, in seconds`,
      kind: 'number',
      value,
      tolerance: Math.max(0.5, Math.abs(value) * 0.004),
      answer: String(value),
      hint: shape === 'cylinder' ? 'T = 2A(√H1 − √H2) / (C_d a √(2g)) with A and a the tank and orifice areas in m².' : 'T = π/(C_d a √(2g)) × (14/15) R^2.5 for a full hemisphere.',
      working: out.lines.slice(0, 3),
    };
  },
  fisherlda(r) {
    const cluster = (cx: number, cy: number): [number, number][] => [
      [cx + int(r, -1, 1), cy + int(r, -1, 1)],
      [cx + int(r, -2, 0), cy + int(r, 0, 2)],
      [cx + int(r, 0, 2), cy + int(r, -2, 0)],
    ];
    let a: [number, number][] = [];
    let b: [number, number][] = [];
    for (let tries = 0; tries < 40; tries++) {
      a = cluster(int(r, 1, 3), int(r, 1, 3));
      b = cluster(int(r, 5, 8), int(r, 3, 7));
      const sa = a.map((p) => p.join(', ')).join('; ');
      const sb = b.map((p) => p.join(', ')).join('; ');
      if (new Set([...a, ...b].map((p) => p.join(','))).size === 6) {
        const p = parseLda(sa, sb, '');
        if (p.values) break;
      }
    }
    const out = solveLda({ a, b, test: null });
    const askAngle = r() < 0.5;
    const value = askAngle ? out.angle : out.J;
    const list = (ps: [number, number][]) => ps.map((p) => `(${p[0]}, ${p[1]})`).join(', ');
    return {
      prompt: [
        `Class A: ${list(a)}. Class B: ${list(b)}.`,
        askAngle
          ? "Fisher's direction is w = Sw⁻¹ (mA − mB), where Sw is the sum of each class's scatter matrix Σ (x − m)(x − m)ᵀ. At what angle to the x axis does the line along w lie, between 0° and 180°?"
          : 'With Sw the sum of each class\'s scatter matrix Σ (x − m)(x − m)ᵀ, what is the largest Fisher ratio J = (mA − mB)ᵀ Sw⁻¹ (mA − mB)?',
      ],
      ask: askAngle ? 'Angle of w (degrees)' : 'J',
      kind: 'number',
      value,
      tolerance: askAngle ? 0.3 : Math.abs(value) * 0.004,
      answer: ldaSig(value),
      hint: 'Find both means, add the two scatter matrices, invert the 2 × 2 Sw and multiply by mA − mB.',
      working: askAngle ? [out.lines[0]!, out.lines[2]!, out.lines[3]!, out.lines[4]!] : [out.lines[0]!, out.lines[2]!, out.lines[3]!, out.lines[5]!],
    };
  },
  lcom(r) {
    const pool = ['a', 'b', 'c', 'd', 'e'];
    const m = pick(r, [4, 5] as const);
    const methods = Array.from({ length: m }, (_, i) => {
      const uses = pool.filter(() => r() < 0.35);
      return { name: `m${i + 1}`, uses: uses.length ? uses : [pick(r, pool)] };
    });
    const out = solveLcom({ methods });
    const kind = pick(r, ['ck', 'groups', 'hs'] as const);
    const value = kind === 'ck' ? out.ck : kind === 'groups' ? out.groups.length : out.hs;
    return {
      prompt: [
        `A class has ${m} methods. The attributes each one uses: ${methods.map((x) => `${x.name} {${x.uses.join(', ')}}`).join(', ')}.`,
        kind === 'ck'
          ? "What is Chidamber and Kemerer's LCOM = max(P − Q, 0), where P counts method pairs sharing no attribute and Q pairs sharing at least one?"
          : kind === 'groups'
            ? 'Join two methods when they share an attribute. Into how many connected groups do the methods fall?'
            : "What is Henderson-Sellers' LCOM* = (mean number of methods using each attribute − m) / (1 − m)?",
      ],
      ask: kind === 'ck' ? 'LCOM' : kind === 'groups' ? 'Number of groups' : 'LCOM*',
      kind: 'number',
      value,
      tolerance: kind === 'hs' ? 0.002 : 0,
      answer: kind === 'hs' ? lcomSig(value) : String(value),
      hint: kind === 'hs' ? 'Count how many methods use each attribute, average those counts, then subtract m and divide by 1 − m.' : 'List every pair of methods and check whether their attribute sets overlap.',
      working: kind === 'ck' ? [out.lines[0]!, out.lines[1]!, out.lines[2]!] : kind === 'groups' ? [out.lines[3]!] : [out.lines[4]!, out.lines[5]!],
    };
  },
  bully(r) {
    const n = int(r, 5, 9);
    const crashed = [n];
    if (r() < 0.5) crashed.push(int(r, 2, n - 1));
    const dead = new Set(crashed);
    const live = Array.from({ length: n }, (_, i) => i + 1).filter((p) => !dead.has(p));
    const initiator = pick(r, live.slice(0, -1).length ? live.slice(0, -1) : live);
    const out = solveBully({ n, crashed: [...dead].sort((a, b) => a - b), initiator });
    const kind = pick(r, ['election', 'ok', 'total'] as const);
    const value = out[kind];
    return {
      prompt: [
        `Processes P1 to P${n} use the bully algorithm (the highest number wins). ${out.input.crashed.map((p) => `P${p}`).join(' and ')} ${out.input.crashed.length === 1 ? 'has' : 'have'} crashed. P${initiator} notices the coordinator is down and starts an election.`,
        'Count every message sent, including those sent to crashed processes (the sender cannot know they have crashed).',
        kind === 'election' ? 'How many ELECTION messages are sent in all?' : kind === 'ok' ? 'How many OK replies are sent in all?' : 'How many ELECTION, OK and COORDINATOR messages are sent in all?',
      ],
      ask: kind === 'election' ? 'ELECTION messages' : kind === 'ok' ? 'OK messages' : 'Total messages',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Every live process from the starter upwards holds one election, sending ELECTION to every higher number; each live higher process answers OK. The winner sends COORDINATOR to every lower number.',
      working: [...out.steps.map((s) => s.note), out.answer],
    };
  },
  romberg(r) {
    const fx = pick(r, [
      { f: '1/(1+x)', show: '1/(1 + x)' },
      { f: '1/(1+x^2)', show: '1/(1 + x²)' },
      { f: 'exp(x)', show: 'eˣ' },
      { f: 'sqrt(x)', show: '√x' },
      { f: 'x*exp(x)', show: 'x·eˣ' },
      { f: 'ln(x)', show: 'ln x' },
    ] as const);
    const a = fx.f === 'ln(x)' ? 1 : pick(r, [0, 1] as const);
    const b = a + pick(r, [1, 2] as const);
    const out = solveRomberg({ f: fx.f, a, b, levels: 2 });
    const kind = pick(r, ['r11', 'r21', 'r22'] as const);
    const value = kind === 'r11' ? out.table[1]![1]! : kind === 'r21' ? out.table[2]![1]! : out.table[2]![2]!;
    const name = kind === 'r11' ? 'R(1,1)' : kind === 'r21' ? 'R(2,1)' : 'R(2,2)';
    return {
      prompt: [
        `Estimate ∫ ${fx.show} dx from ${a} to ${b} by Romberg integration. R(i,0) is the trapezoidal rule with 2^i strips, and R(i,j) = R(i,j−1) + (R(i,j−1) − R(i−1,j−1))/(4^j − 1).`,
        `What is ${name}? Give 4 decimal places.`,
      ],
      ask: name,
      kind: 'number',
      value,
      tolerance: 0.0005,
      answer: value.toFixed(4),
      hint: 'Work out the trapezoidal rule with 1, 2 and 4 strips first, then extrapolate along each row, dividing by 3 for the first step and 15 for the second.',
      working: out.lines.slice(0, kind === 'r11' ? 3 : kind === 'r21' ? 5 : 6),
    };
  },
  birthday(r) {
    const d = pick(r, [365, 100, 50, 1000] as const);
    const kind = pick(r, ['chance', 'needed'] as const);
    if (kind === 'chance') {
      const n = int(r, 5, Math.min(40, Math.round(Math.sqrt(d) * 1.6)));
      const out = solveBirthday({ n, d, target: 50 });
      const value = Math.round(out.exact * 10000) / 100;
      return {
        prompt: [`${n} people each have one of ${d} equally likely days, independently.`, 'What is the chance (in %) that at least two of them share a day? Give 2 decimal places.'],
        ask: 'Chance of a shared day (%)',
        kind: 'number',
        value,
        tolerance: 0.05,
        answer: value.toFixed(2),
        hint: 'Find the chance that all days differ, (d/d)·((d − 1)/d)·…·((d − n + 1)/d), and subtract it from 1.',
        working: [`P(all different) = ∏ (1 − k/${d}) for k = 0…${n - 1} = ${(1 - out.exact).toFixed(6)}`, `P(at least one match) = 1 − ${(1 - out.exact).toFixed(6)} = ${out.exact.toFixed(6)}, so ${value.toFixed(2)}%.`],
      };
    }
    const target = pick(r, [50, 75, 90, 99] as const);
    const out = solveBirthday({ n: 2, d, target });
    return {
      prompt: [`People each have one of ${d} equally likely days, independently.`, `What is the smallest group in which the chance that at least two share a day is ${target}% or more?`],
      ask: 'Smallest group size',
      kind: 'number',
      value: out.needed,
      tolerance: 0,
      answer: String(out.needed),
      hint: 'Multiply (1 − k/d) for k = 0, 1, 2, … until 1 minus the product reaches the target. √(2d ln(1/(1 − p))) gets you close.',
      working: [`√(2 × ${d} × ln(1/(1 − ${target / 100}))) ≈ ${out.neededApprox.toFixed(2)}, a starting guess.`, `Exactly, the chance first reaches ${target}% with ${out.needed} people.`],
    };
  },
  chrompoly(r) {
    const shape = pick(r, ['cycle', 'path', 'star', 'complete', 'wheel', 'random'] as const);
    const n = shape === 'complete' ? int(r, 3, 4) : int(r, 4, 6);
    const names = 'ABCDEF'.slice(0, n).split('');
    const edges: string[] = [];
    const add = (a: number, b: number) => edges.push(`${names[a]}-${names[b]}`);
    if (shape === 'cycle') for (let i = 0; i < n; i++) add(i, (i + 1) % n);
    else if (shape === 'path') for (let i = 0; i + 1 < n; i++) add(i, i + 1);
    else if (shape === 'star') for (let i = 1; i < n; i++) add(0, i);
    else if (shape === 'complete') for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) add(i, j);
    else if (shape === 'wheel') {
      for (let i = 1; i < n; i++) add(0, i);
      for (let i = 1; i < n; i++) add(i, i + 1 < n ? i + 1 : 1);
    } else {
      for (let i = 0; i + 1 < n; i++) add(i, i + 1);
      for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (r() < 0.3) add(i, j);
    }
    const graph = parseSimpleGraph(edges.join(', ')).graph!;
    const kind = pick(r, ['value', 'value', 'chi'] as const);
    const k = int(r, 2, 4);
    const out = solveChromPoly({ graph, k });
    const value = kind === 'chi' ? out.chi : out.value;
    return {
      prompt: [`A graph has vertices ${names.join(', ')} and edges ${edges.join(', ')}.`, kind === 'chi' ? 'What is its chromatic number (the fewest colours for a proper colouring)?' : `How many proper colourings use at most ${k} colours, that is, what is P(G, ${k})?`],
      ask: kind === 'chi' ? 'Chromatic number' : `P(G, ${k})`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: kind === 'chi' ? 'Look for a triangle (needs 3), an odd cycle (needs 3) or a K4 (needs 4); then try to colour with that many.' : 'Colour the vertices one at a time and multiply the choices left for each, or use P(G) = P(G − e) − P(G / e). A tree on n vertices gives k(k − 1)^(n − 1).',
      working: [`P(G, k) = ${out.poly}.`, kind === 'chi' ? `P(G, ${out.chi - 1}) = 0 but P(G, ${out.chi}) > 0, so the chromatic number is ${out.chi}.` : `Put k = ${k}: P(G, ${k}) = ${out.value}.`],
    };
  },
  schmitt(r) {
    const kind = pick(r, ['inverting', 'noninverting'] as const);
    const vsat = pick(r, [10, 12, 13.5, 15] as const);
    const r1 = pick(r, [1, 2, 4.7, 10] as const);
    // Rf at least 4 × R1 keeps the thresholds inside the supply, as in real circuits.
    const rf = pick(r, [10, 22, 47, 100].filter((x) => x >= 4 * r1));
    const vref = pick(r, [0, 0, 1, 2, -1] as const);
    const out = solveSchmitt({ kind, vsat, r1, rf, vref, amp: 5 });
    const vr = schSig(vref);
    const ask = pick(r, ['utp', 'ltp', 'width'] as const);
    const value = Math.round((ask === 'utp' ? out.utp : ask === 'ltp' ? out.ltp : out.width) * 1000) / 1000;
    const circuit =
      kind === 'inverting'
        ? `An inverting Schmitt trigger has its input on the − terminal. Rf = ${rf} kΩ runs from the output to the + terminal and R1 = ${r1} kΩ from the + terminal to a ${vr} V reference.`
        : `A non-inverting Schmitt trigger feeds its input through R1 = ${r1} kΩ to the + terminal, with Rf = ${rf} kΩ from the output to the + terminal and the − terminal at ${vr} V.`;
    const label = ask === 'utp' ? 'Upper threshold UTP (V)' : ask === 'ltp' ? 'Lower threshold LTP (V)' : 'Hysteresis width UTP − LTP (V)';
    return {
      prompt: [circuit, `The output saturates at ±${vsat} V. Find the ${ask === 'utp' ? 'upper threshold UTP' : ask === 'ltp' ? 'lower threshold LTP' : 'hysteresis width UTP − LTP'} in volts (3 decimal places).`],
      ask: label,
      kind: 'number',
      value,
      tolerance: 0.002,
      answer: String(value),
      hint:
        kind === 'inverting'
          ? 'It switches when the input equals V+ = (R1·Vout + Rf·Vref)/(R1 + Rf); put Vout = +Vsat for UTP and −Vsat for LTP.'
          : 'It switches when V+ = (Rf·Vin + R1·Vout)/(R1 + Rf) equals Vref; solve for Vin with Vout = −Vsat (UTP) and +Vsat (LTP).',
      working: [
        kind === 'inverting'
          ? `UTP = (${r1} × ${vsat} + ${rf} × ${vr})/(${r1} + ${rf}) = ${schSig(out.utp)} V; LTP = (−${r1} × ${vsat} + ${rf} × ${vr})/(${r1} + ${rf}) = ${schSig(out.ltp)} V.`
          : `UTP = (${vr} × (${r1} + ${rf}) + ${r1} × ${vsat})/${rf} = ${schSig(out.utp)} V; LTP = (${vr} × (${r1} + ${rf}) − ${r1} × ${vsat})/${rf} = ${schSig(out.ltp)} V.`,
        `Hysteresis = UTP − LTP = ${schSig(out.width)} V.`,
      ],
    };
  },
  pla(r) {
    const n = 3;
    const sets = [0, 1].map(() => {
      const s = Array.from({ length: 8 }, (_, v) => v).filter(() => r() < 0.45);
      return s.length ? s : [int(r, 0, 7)];
    });
    const out = solvePla(parsePla(String(n), sets.map((s, i) => `F${i + 1}: ${s.join(' ')}`).join('; ')).values!);
    const kind = pick(r, ['pla', 'pla', 'pal'] as const);
    const value = kind === 'pla' ? out.terms.length : out.palTerms;
    const fns = sets.map((s, i) => `F${i + 1}(A, B, C) = Σm(${s.join(', ')})`).join(' and ');
    return {
      prompt: [`Two outputs of the same inputs: ${fns}.`, kind === 'pla' ? 'What is the fewest product terms a PLA needs to make both, sharing terms between the outputs where it helps?' : 'A PAL cannot share product terms between outputs. How many product terms does it need if each output is minimised on its own?'],
      ask: kind === 'pla' ? 'PLA product terms' : 'PAL product terms',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: kind === 'pla' ? 'Minimise each output, then look for a product term (even a smaller one) that both outputs could use, such as one that covers only minterms they have in common.' : 'Minimise each output separately on a K-map and add up the number of product terms.',
      working: [...out.outputs.map((o) => `${o.name} alone = ${o.alone} (${o.aloneTerms} term${o.aloneTerms === 1 ? '' : 's'}); in the PLA ${o.name} = ${o.sop}.`), `PLA terms: ${out.terms.map((t) => t.term).join(', ')}, so ${out.terms.length}; the PAL needs ${out.palTerms}.`],
    };
  },
  renaming(r) {
    const ops = ['ADD', 'SUB', 'MUL', 'AND'] as const;
    const reg = () => `R${int(r, 1, 4)}`;
    const code = Array.from({ length: int(r, 4, 5) }, () => `${pick(r, ops)} ${reg()}, ${reg()}, ${reg()}`);
    const out = solveRenaming(parseRenaming(code.join('; ')).values!);
    const kind = pick(r, ['RAW', 'WAR', 'WAW', 'chain'] as const);
    const value = kind === 'chain' ? out.chainAfter : out.counts[kind];
    const what = kind === 'RAW' ? 'true (RAW)' : kind === 'WAR' ? 'anti (WAR)' : 'output (WAW)';
    return {
      prompt: [
        `The first register is the destination: ${code.map((c, i) => `${i + 1}. ${c}`).join('; ')}.`,
        kind === 'chain'
          ? 'After every result is renamed to a fresh register, how many instructions are on the longest chain of dependences?'
          : `Counting only the nearest dependence for each register (the latest writer, or the reads since that write), how many ${what} dependences are there?`,
      ],
      ask: kind === 'chain' ? 'Longest chain after renaming' : `${kind} dependences`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        kind === 'RAW'
          ? 'For each register an instruction reads, find the latest earlier instruction that wrote it.'
          : kind === 'WAR'
            ? 'For each register an instruction writes, count the earlier instructions that read it since it was last written.'
            : kind === 'WAW'
              ? 'For each register an instruction writes, is there an earlier instruction that also wrote it? Count only the latest one.'
              : 'Renaming leaves only RAW. Follow the RAW arrows and count the instructions on the longest path.',
      working: [
        `Dependences: ${out.deps.map((d) => `${d.kind} ${d.from}→${d.to} (${d.reg})`).join(', ') || 'none'}.`,
        `Renamed: ${out.renamed.join('; ')}. Longest chain ${out.chainBefore} before renaming, ${out.chainAfter} after.`,
      ],
    };
  },
  sethi(r) {
    const names = 'abcdefgh'.split('');
    let next = 0;
    const build = (d: number): string => (d === 0 || r() < 0.2 ? names[next++ % 8]! : `(${build(d - 1)} ${pick(r, ['+', '-', '*'] as const)} ${build(d - 1)})`);
    const expr = build(int(r, 3, 4)).replace(/^\((.*)\)$/, '$1');
    const out = solveSethi(parseSethi(expr, '8').values!);
    return {
      prompt: [`Build the expression tree of ${expr}.`, 'Label it by the Sethi–Ullman rule (a left leaf 1, a right leaf 0; equal children give one more, unequal the larger). What is the label of the root, the fewest registers that evaluate it with no stores?'],
      ask: 'Label of the root',
      kind: 'number',
      value: out.need,
      tolerance: 0,
      answer: String(out.need),
      hint: 'Work from the leaves up. Only two children with the same label push the parent one higher.',
      working: [`Labels in preorder: ${out.nodes.map((n) => `${n.text} ${n.label}`).join(', ')}.`, `The root is labelled ${out.need}.`],
    };
  },
  nulls(r) {
    const names = ['Asha', 'Ravi', 'Meera', 'Kiran', 'Sara', 'Dev'];
    const n = int(r, 4, 6);
    const rows = names.slice(0, n).map((nm) => [nm, r() < 0.25 ? 'NULL' : pick(r, ['CS', 'EE', 'ME'] as const), r() < 0.25 ? 'NULL' : String(int(r, 3, 9) * 10000)]);
    const table = ['name, dept, salary', ...rows.map((x) => x.join(', '))].join('\n');
    const where = pick(r, ["salary > 50000 OR dept = 'CS'", "NOT (dept = 'EE')", "dept <> 'ME' AND salary >= 40000", "dept NOT IN ('CS', NULL)", "salary < 60000 OR dept IS NULL", "NOT (salary > 50000 AND dept = 'CS')"] as const);
    const out = solveNulls(parseNulls(table, where).values!);
    const kind = pick(r, ['kept', 'kept', 'unknown'] as const);
    const value = kind === 'kept' ? out.kept : out.unknown;
    return {
      prompt: [`Table emp(name, dept, salary): ${rows.map((x) => `(${x.join(', ')})`).join(', ')}.`, kind === 'kept' ? `How many rows does SELECT * FROM emp WHERE ${where} return?` : `For WHERE ${where}, how many rows are UNKNOWN (in neither WHERE c nor WHERE NOT c)?`],
      ask: kind === 'kept' ? 'Rows returned' : 'UNKNOWN rows',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'A comparison with NULL is UNKNOWN. FALSE AND x is FALSE, TRUE OR x is TRUE, and WHERE keeps only TRUE rows.',
      working: [out.rows.map((x) => `${nullShow(x.cells[0]!)}: ${x.result === 'T' ? 'TRUE' : x.result === 'F' ? 'FALSE' : 'UNKNOWN'}`).join(', ') + '.', `${out.kept} TRUE (returned), ${out.falseRows} FALSE, ${out.unknown} UNKNOWN.`],
    };
  },
  mosfet(r) {
    const vt = pick(r, [0.5, 1, 1.5, 2] as const);
    const k = pick(r, [0.5, 1, 2, 4] as const);
    const vdd = pick(r, [5, 10, 12, 15] as const);
    const rd = pick(r, [1, 2, 3.3, 4.7, 5, 10] as const);
    const vgs = vt + pick(r, [0.5, 1, 1.5, 2, 3] as const);
    const out = solveMosfet({ vt, k, lambda: 0, vdd, rd, vgs });
    const ask = pick(r, ['id', 'vds'] as const);
    const value = Math.round((ask === 'id' ? out.id : out.vds) * 1000) / 1000;
    const vov = vgs - vt;
    const satId = 0.5 * k * vov * vov;
    return {
      prompt: [
        `An n-channel enhancement MOSFET has Vt = ${vt} V and k = μnCox·W/L = ${k} mA/V² (ignore λ). Its source is grounded, VGS = ${vgs} V, and the drain goes through RD = ${rd} kΩ to VDD = ${vdd} V.`,
        `Find ${ask === 'id' ? 'the drain current ID in mA' : 'VDS in volts'} (3 decimal places). Decide the region first.`,
      ],
      ask: ask === 'id' ? 'Drain current ID (mA)' : 'Drain–source voltage VDS (V)',
      kind: 'number',
      value,
      tolerance: 0.002,
      answer: String(value),
      hint: 'Assume saturation: ID = ½k(VGS − Vt)², VDS = VDD − ID·RD. If that VDS is below VGS − Vt, it is in triode instead: solve VDS = VDD − RD·k[(VGS − Vt)VDS − VDS²/2] for the smaller root.',
      working: [
        `Vov = VGS − Vt = ${mosSig(vov)} V. Saturation guess: ID = ½ × ${k} × ${mosSig(vov)}² = ${mosSig(satId)} mA, VDS = ${vdd} − ${mosSig(satId)} × ${rd} = ${mosSig(vdd - satId * rd)} V.`,
        out.region === 'saturation'
          ? `${mosSig(out.vds)} V ≥ ${mosSig(vov)} V, so the guess holds: ID = ${mosSig(out.id)} mA, VDS = ${mosSig(out.vds)} V.`
          : `That is below ${mosSig(vov)} V, so it is in triode. Solving the quadratic gives VDS = ${mosSig(out.vds)} V and ID = (VDD − VDS)/RD = ${mosSig(out.id)} mA.`,
      ],
    };
  },
  philosophers(r) {
    const n = int(r, 3, 5);
    const strategy = pick(r, ['naive', 'naive', 'ordered', 'oddeven', 'waiter'] as const);
    // Half the time everyone starts together, which is how the naive strategy deadlocks.
    const start = r() < 0.5 ? Array.from({ length: n }, (_, i) => i + 1) : [];
    const steps = [...start, ...Array.from({ length: 9 - start.length }, () => int(r, 1, n))];
    const out = solvePhilosophers({ n, strategy, steps });
    const ask = pick(r, ['meals', 'deadlock'] as const);
    const value = ask === 'meals' ? out.meals : (out.deadlockStep ?? 0);
    const rule =
      strategy === 'naive'
        ? 'Each picks up its left fork Fi first, then its right fork.'
        : strategy === 'ordered'
          ? 'Each picks up its lower-numbered fork first, then the other.'
          : strategy === 'oddeven'
            ? 'Odd-numbered philosophers pick up the left fork first, even-numbered ones the right fork first.'
            : `Each picks up its left fork first, but a waiter lets at most ${n - 1} philosophers hold forks at once.`;
    return {
      prompt: [
        `${n} philosophers sit round a table; Pi has fork Fi on its left and F(i+1) on its right (P${n}'s right fork is F1). ${rule}`,
        'On its turn a philosopher with no fork tries its first fork, one with a fork tries its second (and then eats), and one that is eating puts both down, finishing a meal. A fork that is held means it waits.',
        `Turns: ${steps.map((p) => `P${p}`).join(' ')}. ${ask === 'meals' ? 'How many meals are finished?' : 'After which turn is there a deadlock (no one can do anything)? Answer 0 if never.'}`,
      ],
      ask: ask === 'meals' ? 'Meals finished' : 'Turn of the deadlock (0 if none)',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Keep a table of who holds each fork and replay the turns one by one. A deadlock is when every philosopher is waiting for a fork held by the next one.',
      working: [
        `First and second forks: ${Array.from({ length: n }, (_, i) => `P${i + 1} F${philOrder(n, strategy, i + 1).join('→F')}`).join(', ')} (${PHIL_STRATEGY_LABEL[strategy].toLowerCase()}).`,
        ...out.rows.map((x) => `${x.step}. ${x.note}`),
        out.answer,
      ],
    };
  },
  adaboost(r) {
    const n = int(r, 5, 7);
    // Labels with both classes that one stump cannot split perfectly.
    let points = Array.from({ length: n }, (_, i) => ({ x: i + 1, y: (r() < 0.5 ? 1 : -1) as 1 | -1 }));
    for (let tries = 0; bestStump(points, Array<number>(n).fill(1 / n)).error === 0 && tries < 20; tries++) points = points.map((p) => ({ ...p, y: (r() < 0.5 ? 1 : -1) as 1 | -1 }));
    if (bestStump(points, Array<number>(n).fill(1 / n)).error === 0) points[0] = { x: 1, y: (-points[1]!.y) as 1 | -1 };
    if (bestStump(points, Array<number>(n).fill(1 / n)).error === 0) points[n - 1] = { x: n, y: (-points[n - 2]!.y) as 1 | -1 };
    const out = solveAdaboost({ points, rounds: 1 });
    const t = out.rounds[0]!;
    const ask = pick(r, ['error', 'alpha', 'right'] as const);
    const m = t.wrong.length;
    const value = Math.round((ask === 'error' ? t.error : ask === 'alpha' ? t.alpha : 1 / (2 * (n - m))) * 1000) / 1000;
    return {
      prompt: [
        `Points on a line with labels: ${points.map((p) => `${p.x}${p.y === 1 ? '+' : '−'}`).join(' ')}. AdaBoost starts with equal weights and uses decision stumps "x > θ → one label, else the other".`,
        ask === 'error'
          ? 'What is the weighted error ε of the best stump in round 1 (3 decimal places)?'
          : ask === 'alpha'
            ? 'What vote α = ½ ln((1 − ε)/ε) does the round-1 stump get (3 decimal places)?'
            : 'After round 1 the weights are updated and rescaled to add up to 1. What is the new weight of each point the stump got right (3 decimal places)?',
      ],
      ask: ask === 'error' ? 'Round-1 error ε' : ask === 'alpha' ? 'Round-1 vote α' : 'New weight of a correct point',
      kind: 'number',
      value,
      tolerance: 0.002,
      answer: String(value),
      hint: 'Try a threshold between every pair of neighbours (and outside them), both ways round; the best stump makes the fewest mistakes, each weighing 1/n. After the update the wrong points share ½ and the right points share the other ½.',
      working: [
        `Best stump: ${adaStumpText(t.theta, t.sign)}, wrong on ${m} of ${n} points, so ε = ${m}/${n} = ${adaSig(t.error)}.`,
        `α = ½ ln((1 − ${adaSig(t.error)})/${adaSig(t.error)}) = ${adaSig(t.alpha)}.`,
        `New weights: each wrong point ½/${m} = ${adaSig(1 / (2 * m))}, each right point ½/${n - m} = ${adaSig(1 / (2 * (n - m)))}.`,
      ],
    };
  },
  momentdist(r) {
    const left = pick(r, ['fixed', 'pinned'] as const);
    const l1 = pick(r, [4, 5, 6, 8] as const);
    const l2 = pick(r, [3, 4, 5, 6] as const);
    const i2 = pick(r, [1, 1, 2] as const);
    const w1 = pick(r, [10, 12, 15, 20] as const);
    const w2 = pick(r, [0, 10, 15, 20] as const);
    const p2 = w2 === 0 ? pick(r, [20, 30, 40] as const) : 0;
    const input = { left, right: 'pinned' as const, spans: [{ l: l1, i: 1, w: w1, p: 0 }, { l: l2, i: i2, w: w2, p: p2 }] };
    const out = solveMomentDist(input);
    const ask = pick(r, ['dfba', 'mb'] as const);
    const value = Math.round((ask === 'dfba' ? out.df[1]! : Math.abs(out.support[1]!)) * 1000) / 1000;
    const k1 = 1 / l1;
    const k2 = i2 / l2;
    return {
      prompt: [
        `A continuous beam ABC is ${left} at A and pinned at B and C. AB is ${l1} m long with I and carries ${w1} kN/m; BC is ${l2} m long with ${i2 === 1 ? 'I' : `${i2}I`} and carries ${w2 ? `${w2} kN/m` : `${p2} kN at its midspan`}.`,
        ask === 'dfba'
          ? 'Using stiffness 4EI/L for both spans, what is the distribution factor of member BA at joint B (3 decimal places)?'
          : 'Using moment distribution, what is the size of the hogging bending moment over support B, in kN·m (3 decimal places)?',
      ],
      ask: ask === 'dfba' ? 'Distribution factor of BA' : 'Hogging moment at B (kN·m)',
      kind: 'number',
      value,
      tolerance: ask === 'dfba' ? 0.002 : Math.max(0.01, value * 0.002),
      answer: String(value),
      hint: 'FEMs: wL²/12 or PL/8. DF at B = (I/L of the member)/(sum of I/L at B). Balance each joint, carry half over, and repeat until the carry-overs are tiny (or use the modified stiffness 3EI/L for BC, whose far end is pinned).',
      working: [
        `FEMs: AB −${mdSig(out.fem[1]!)}, BA +${mdSig(out.fem[1]!)}, BC ${mdSig(out.fem[2]!)}, CB +${mdSig(out.fem[3]!)} kN·m.`,
        `k_BA = 1/${l1} = ${mdSig(k1)}, k_BC = ${i2}/${l2} = ${mdSig(k2)}, so DF_BA = ${mdSig(out.df[1]!)} and DF_BC = ${mdSig(out.df[2]!)}${left === 'fixed' ? '; DF at A is 0 (fixed)' : '; DF at A is 1 (pinned)'} and at C is 1.`,
        `After ${out.cycles.length} cycles: M_BA = ${mdSig(out.final[1]!)}, M_BC = ${mdSig(out.final[2]!)} kN·m, so the support moment at B is ${mdSig(out.support[1]!)} kN·m.`,
      ],
    };
  },
  ammod(r) {
    const ac = pick(r, [10, 20, 50, 100, 200] as const);
    const mu = pick(r, [0.2, 0.4, 0.5, 0.6, 0.8, 1] as const);
    const fc = pick(r, [500, 800, 1000, 1200, 1500] as const);
    const fm = pick(r, [2, 3, 4, 5, 10] as const);
    const R = pick(r, [10, 50, 75, 100] as const);
    const out = solveAmMod({ mode: 'amps', ac, am: ac * mu, fc: fc * 1e3, fm: fm * 1e3, r: R });
    const ask = pick(r, ['mu', 'pt', 'eff', 'bw', 'usb'] as const);
    const value =
      ask === 'mu' ? Math.round(out.mu * 100) / 100 : ask === 'pt' ? Math.round(out.pt * 1000) / 1000 : ask === 'eff' ? Math.round(out.efficiency * 100 * 100) / 100 : ask === 'bw' ? 2 * fm : fc + fm;
    const prompt =
      ask === 'mu'
        ? [`An AM wave seen on an oscilloscope has an envelope that swings between Vmax = ${amSig(out.vmax)} V and Vmin = ${amSig(out.vmin)} V.`, 'What is the modulation index μ (2 decimal places)?']
        : [
            `A ${amSig(ac)} V, ${fc} kHz carrier is amplitude modulated (DSB-FC) by a ${fm} kHz tone of ${amSig(ac * mu)} V and fed into a ${R} Ω load.`,
            ask === 'pt'
              ? 'What is the total transmitted power, in watts (3 decimal places)?'
              : ask === 'eff'
                ? 'What percentage of the total power is in the two sidebands (2 decimal places)?'
                : ask === 'bw'
                  ? 'What bandwidth does the AM wave need, in kHz?'
                  : 'At what frequency is the upper side frequency, in kHz?',
          ];
    return {
      prompt,
      ask: ask === 'mu' ? 'Modulation index μ' : ask === 'pt' ? 'Total power (W)' : ask === 'eff' ? 'Power in the sidebands (%)' : ask === 'bw' ? 'Bandwidth (kHz)' : 'Upper side frequency (kHz)',
      kind: 'number',
      value,
      tolerance: ask === 'mu' ? 0.005 : ask === 'pt' ? Math.max(0.01, value * 0.002) : ask === 'eff' ? 0.05 : 0.001,
      answer: String(value),
      hint: 'μ = Am/Ac = (Vmax − Vmin)/(Vmax + Vmin). Pc = Ac²/(2R) and Pt = Pc(1 + μ²/2), so the sidebands carry μ²/(2 + μ²) of it. The side frequencies are fc ± fm, so the bandwidth is 2fm.',
      working: [
        `μ = ${amSig(ac * mu)}/${amSig(ac)} = ${amSig(out.mu)}; Vmax = Ac(1 + μ) = ${amSig(out.vmax)} V, Vmin = Ac(1 − μ) = ${amSig(out.vmin)} V.`,
        `Pc = ${amSig(ac)}²/(2 × ${R}) = ${amWatts(out.pc)}; Pt = Pc(1 + μ²/2) = ${amWatts(out.pt)}; sidebands ${amWatts(2 * out.pSide)} = ${amSig(out.efficiency * 100)}% of Pt.`,
        `Side frequencies ${amHz(out.lsb)} and ${amHz(out.usb)}, bandwidth 2fm = ${amHz(out.bandwidth)}.`,
      ],
    };
  },
  mcdc(r) {
    const expr = pick(r, ['a & b & c', 'a | b | c', 'a & (b | c)', '(a | b) & c', 'a | b & c', 'a & b | c & d', '(a | b) & (c | d)', 'a & ~b | c', 'a | a & b', '(a & b) | (a & c)'] as const);
    const out = solveMcdc(parseMcdc(expr, '').values!);
    const n = out.input.conditions.length;
    const ci = int(r, 0, n - 1);
    const name = out.input.conditions[ci]!;
    const ask = pick(r, ['min', 'pairs'] as const);
    const value = ask === 'min' ? out.minimal.length : out.pairs[ci]!.length;
    return {
      prompt: [
        `A program contains the decision if (${expr.replace(/&/g, '&&').replace(/\|/g, '||').replace(/~/g, '!')}) with the ${n} conditions ${out.input.conditions.join(', ')}.`,
        ask === 'min'
          ? 'What is the smallest number of tests that gives modified condition/decision coverage (MC/DC)?'
          : `How many unique-cause independence pairs does condition ${name} have in the full truth table (pairs of rows that differ only in ${name} and give different outcomes)?`,
      ],
      ask: ask === 'min' ? 'Smallest MC/DC test set' : `Independence pairs of ${name}`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Write the truth table. For each condition, flip only that condition in every row and see whether the outcome changes; those pairs show it matters on its own. MC/DC needs one such pair per condition, and pairs can share rows.',
      working: [
        ...out.input.conditions.map((c, i) => `${c}: ${out.pairs[i]!.length ? out.pairs[i]!.map((p) => `(${mcdcBits(p.rows[0], n)}, ${mcdcBits(p.rows[1], n)})`).join(' ') : 'no pair'}`),
        out.answer,
      ],
    };
  },
  shock(r) {
    const m1 = pick(r, [1.5, 1.8, 2, 2.2, 2.5, 3] as const);
    const t1 = pick(r, [220, 250, 288, 300] as const);
    const p1 = pick(r, [50, 80, 100, 101.325] as const);
    const out = solveShock({ gamma: 1.4, m1, p1, t1, r: 287 });
    const ask = pick(r, ['m2', 'p2', 't2', 'p0', 'v2'] as const);
    const value = Math.round((ask === 'm2' ? out.m2 : ask === 'p2' ? out.p2 : ask === 't2' ? out.t2 : ask === 'p0' ? out.p0Ratio : out.v2) * 1000) / 1000;
    return {
      prompt: [
        `Air (γ = 1.4, R = 287 J/kg·K) at ${p1} kPa and ${t1} K flows at Mach ${m1} into a stationary normal shock.`,
        ask === 'm2'
          ? 'What is the Mach number just behind the shock (3 decimal places)?'
          : ask === 'p2'
            ? 'What is the static pressure just behind the shock, in kPa (3 decimal places)?'
            : ask === 't2'
              ? 'What is the static temperature just behind the shock, in K (3 decimal places)?'
              : ask === 'p0'
                ? 'What is the stagnation pressure ratio p02/p01 across the shock (3 decimal places)?'
                : 'What is the gas velocity just behind the shock, in m/s (3 decimal places)?',
      ],
      ask: ask === 'm2' ? 'Mach number M2' : ask === 'p2' ? 'Pressure p2 (kPa)' : ask === 't2' ? 'Temperature T2 (K)' : ask === 'p0' ? 'p02/p01' : 'Velocity V2 (m/s)',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.002),
      answer: String(value),
      hint: 'M2² = (1 + 0.2M1²)/(1.4M1² − 0.2); p2/p1 = 1 + (2.8/2.4)(M1² − 1); ρ2/ρ1 = 2.4M1²/(0.4M1² + 2); T2/T1 = (p2/p1)/(ρ2/ρ1); V = M√(γRT). The stagnation pressure ratio comes from the normal-shock tables or its formula.',
      working: [
        `M2 = ${shockSig(out.m2)}; p2/p1 = ${shockSig(out.pRatio)}, so p2 = ${shockSig(out.p2)} kPa; ρ2/ρ1 = ${shockSig(out.rhoRatio)}; T2/T1 = ${shockSig(out.tRatio)}, so T2 = ${shockSig(out.t2)} K.`,
        `V1 = ${m1} × √(1.4 × 287 × ${t1}) = ${shockSig(out.v1)} m/s and V2 = V1/(ρ2/ρ1) = ${shockSig(out.v2)} m/s.`,
        `p02/p01 = ${shockSig(out.p0Ratio)}, so ${shockSig((1 - out.p0Ratio) * 100)}% of the stagnation pressure is lost.`,
      ],
    };
  },
  mle(r) {
    const model = pick(r, ['bernoulli', 'poisson', 'exponential', 'normal'] as const);
    const n = int(r, 5, 8);
    const xs = Array.from({ length: n }, () => (model === 'bernoulli' ? (r() < 0.6 ? 1 : 0) : model === 'poisson' ? int(r, 0, 5) : model === 'exponential' ? int(r, 1, 12) / 2 : int(r, 10, 30)));
    if (model === 'normal' && xs.every((x) => x === xs[0])) xs[0] = xs[0]! + 2;
    if (model === 'bernoulli' && xs.every((x) => x === xs[0])) xs[0] = 1 - xs[0]!;
    const out = solveMle({ model, xs });
    const ask = pick(r, model === 'normal' ? (['est', 'sigma'] as const) : (['est', 'se'] as const));
    const raw = ask === 'est' ? out.estimate : ask === 'sigma' ? out.sigma! : out.se!;
    const value = Math.round(raw * 10000) / 10000;
    const what = model === 'bernoulli' ? 'success probability p' : model === 'poisson' ? 'Poisson mean λ' : model === 'exponential' ? 'exponential rate λ' : 'normal mean μ';
    return {
      prompt: [
        `A sample from ${{ bernoulli: 'a Bernoulli', poisson: 'a Poisson', exponential: 'an exponential', normal: 'a normal' }[model]} model: ${xs.join(', ')}.`,
        ask === 'est'
          ? `What is the maximum likelihood estimate of the ${what} (4 decimal places)?`
          : ask === 'sigma'
            ? 'What is the maximum likelihood estimate of σ (dividing by n), to 4 decimal places?'
            : `What is the standard error of the maximum likelihood estimate of the ${what}, from the Fisher information (4 decimal places)?`,
      ],
      ask: ask === 'est' ? `MLE of ${out.param}` : ask === 'sigma' ? 'MLE of σ' : `Standard error of the MLE of ${out.param}`,
      kind: 'number',
      value,
      tolerance: Math.max(0.0005, Math.abs(value) * 0.001),
      answer: String(value),
      hint: 'Write the log-likelihood, differentiate, set it to 0. Bernoulli and Poisson: the mean; exponential: 1/mean; normal: μ = x̄ and σ² = Σ(x − x̄)²/n. The standard error is 1/√(Fisher information): √(p(1 − p)/n), √(λ/n), λ/√n or σ/√n.',
      working: [out.formula, `n = ${n}, Σx = ${mleSig(out.sum)}, x̄ = ${mleSig(out.mean)}.`, out.answer],
    };
  },
  gaussquad(r) {
    const fx = pick(r, [
      { f: '1/(1+x)', show: '1/(1 + x)' },
      { f: '1/(1+x^2)', show: '1/(1 + x²)' },
      { f: 'exp(x)', show: 'eˣ' },
      { f: 'sqrt(x)', show: '√x' },
      { f: 'x*exp(x)', show: 'x·eˣ' },
      { f: 'x^4', show: 'x⁴' },
    ] as const);
    const a = pick(r, [0, 1] as const);
    const b = a + pick(r, [1, 2] as const);
    const n = pick(r, [2, 3] as const);
    const out = solveGaussQuad({ f: fx.f, a, b, n });
    const kind = pick(r, ['value', 'node'] as const);
    if (kind === 'node') {
      const x = out.points[n - 1]!.x;
      return {
        prompt: [
          `The ${n}-point Gauss–Legendre rule on [−1, 1] has its largest node at t = ${out.points[n - 1]!.t.toFixed(6)}.`,
          `Where is that point when the rule is used for ∫ ${fx.show} dx from ${a} to ${b}? Give x to 4 decimal places.`,
        ],
        ask: 'x',
        kind: 'number',
        value: x,
        tolerance: 0.0005,
        answer: x.toFixed(4),
        hint: 'Map t onto [a, b] with x = (b − a)/2 · t + (a + b)/2.',
        working: [out.lines[0]!, out.lines[n]!],
      };
    }
    const nodes = n === 2 ? 't = ±0.577350 (1/√3) with weights 1 and 1' : 't = 0 with weight 8/9 and t = ±0.774597 (√0.6) with weights 5/9';
    return {
      prompt: [
        `Estimate ∫ ${fx.show} dx from ${a} to ${b} by ${n}-point Gauss–Legendre quadrature. On [−1, 1] the rule uses ${nodes}.`,
        'What is the estimate? Give 4 decimal places.',
      ],
      ask: 'the integral',
      kind: 'number',
      value: out.value,
      tolerance: 0.0005,
      answer: out.value.toFixed(4),
      hint: 'Map each node with x = (b − a)/2 · t + (a + b)/2, add up wᵢ·f(xᵢ), then multiply the sum by (b − a)/2.',
      working: out.lines,
    };
  },
  bytestuff(r) {
    const n = int(r, 4, 7);
    const bytes = Array.from({ length: n }, () => pick(r, [0x7e, 0x7d, 0x41, 0x42, 0x10, 0x5e, 0x20, 0x7f, 0x03] as const));
    if (!bytes.some((b) => b === 0x7e || b === 0x7d)) bytes[int(r, 0, n - 1)] = pick(r, [0x7e, 0x7d] as const);
    const mode = pick(r, ['ppp', 'textbook'] as const);
    const out = solveByteStuff({ bytes, mode });
    const data = out.rows.map((x) => x.byte).join(' ');
    const rule = mode === 'ppp' ? 'PPP byte stuffing (a 7E or 7D in the data is sent as 7D followed by the byte XOR 20)' : 'textbook byte stuffing (an escape byte 7D goes in front of every 7E or 7D in the data)';
    const kind = pick(r, ['body', 'length'] as const);
    if (kind === 'length') {
      return {
        prompt: [`A link uses flag 7E and ${rule}.`, `How many bytes long is the whole frame, both flags included, for the data ${data}?`],
        ask: 'Frame length in bytes',
        kind: 'number',
        value: out.frame.length,
        tolerance: 0,
        answer: String(out.frame.length),
        hint: 'Count the data bytes, add one escape byte for every 7E or 7D, then add the two flags.',
        working: [...out.rows.map((x) => x.note), out.answer],
      };
    }
    return {
      prompt: [`A link uses flag 7E and ${rule}.`, `Write the bytes sent between the two flags for the data ${data}.`],
      ask: 'Stuffed bytes, in hex',
      kind: 'text',
      answer: out.body.join(' '),
      hint: mode === 'ppp' ? 'Copy ordinary bytes; replace 7E by 7D 5E and 7D by 7D 5D.' : 'Copy ordinary bytes; put 7D in front of every 7E and every 7D.',
      working: [...out.rows.map((x) => x.note), out.answer],
    };
  },
  decoderfn(r) {
    const n = pick(r, [3, 3, 4] as const);
    const size = 2 ** n;
    const count = int(r, 2, size - 2);
    const all = Array.from({ length: size }, (_, k) => k);
    for (let i = all.length - 1; i > 0; i--) {
      const j = int(r, 0, i);
      [all[i], all[j]] = [all[j]!, all[i]!];
    }
    const ms = all.slice(0, count).sort((a, b) => a - b);
    const test = int(r, 0, size - 1);
    const out = solveDecoderFn({ n, functions: [ms], test });
    const o = out.outs[0]!;
    const vars = out.vars.join('');
    const intro = `F(${out.vars.join(', ')}) = Σm(${ms.join(', ')}) is built from a ${n}-to-${size} decoder and one output gate.`;
    if (pick(r, ['inputs', 'value'] as const) === 'inputs') {
      return {
        prompt: [intro, 'Using an OR gate on its minterm outputs or a NOR gate on the other outputs, whichever is smaller, how many inputs does the gate need?'],
        ask: 'Gate inputs',
        kind: 'number',
        value: o.uses.length,
        tolerance: 0,
        answer: String(o.uses.length),
        hint: `F has ${ms.length} minterms and leaves out ${size - ms.length}; the cheaper gate takes the smaller of the two.`,
        working: [o.note, o.expr],
      };
    }
    return {
      prompt: [intro, `The inputs are ${vars} = ${out.testBits}. What is F, 0 or 1?`],
      ask: 'F',
      kind: 'number',
      value: o.value,
      tolerance: 0,
      answer: String(o.value),
      hint: `Only decoder output D${test} is high. F is 1 exactly when ${test} is one of its minterms.`,
      working: [`${vars} = ${out.testBits} is ${test} in decimal, so only D${test} is high.`, `${test} ${o.value ? 'is' : 'is not'} in Σm(${ms.join(', ')}), so F = ${o.value}.`],
    };
  },
  pigeonhole(r) {
    const ctx = pick(r, [
      { items: 'students', boxes: 'days of the week', k: 7 },
      { items: 'people', boxes: 'birth months', k: 12 },
      { items: 'cards from a full deck', boxes: 'suits', k: 4 },
      { items: 'socks drawn in the dark', boxes: 'colours in the drawer', k: int(r, 2, 6) },
      { items: 'keys', boxes: 'hash table slots', k: int(r, 5, 40) },
    ] as const);
    const k = ctx.k;
    const kind = pick(r, ['least', 'need', 'least'] as const);
    if (kind === 'least') {
      const n = int(r, k + 1, k * 9);
      const out = solvePigeonhole({ n, k, r: 1 });
      return {
        prompt: [`${n} ${ctx.items} are sorted into ${k} ${ctx.boxes}.`, 'However they are sorted, at least how many must end up in the same one?'],
        ask: 'Number certain to share one',
        kind: 'number',
        value: out.guaranteed,
        tolerance: 0,
        answer: String(out.guaranteed),
        hint: `Some group must hold at least ⌈n/k⌉ = ⌈${n}/${k}⌉.`,
        working: [out.proof, out.tight],
      };
    }
    const want = int(r, 2, 6);
    const out = solvePigeonhole({ n: 1, k, r: want });
    return {
      prompt: [`${ctx.items[0]!.toUpperCase()}${ctx.items.slice(1)} are sorted into ${k} ${ctx.boxes}.`, `How many are needed to be certain that at least ${want} share one of them?`],
      ask: 'Smallest number that guarantees it',
      kind: 'number',
      value: out.needed,
      tolerance: 0,
      answer: String(out.needed),
      hint: `With k(r − 1) items every group can hold r − 1, so one more forces r: k(r − 1) + 1.`,
      working: [`${k} × (${want} − 1) = ${k * (want - 1)} can sit ${want - 1} to a group with none reaching ${want}.`, `One more makes ${k} × (${want} − 1) + 1 = ${out.needed}.`],
    };
  },
  bitmapidx(r) {
    const branches = ['CSE', 'ECE', 'ME'] as const;
    const grades = ['A', 'B', 'C'] as const;
    const rows = 8;
    const branch = Array.from({ length: rows }, () => pick(r, branches));
    const grade = Array.from({ length: rows }, () => pick(r, grades));
    const b1 = pick(r, branches);
    const g1 = pick(r, grades);
    const b2 = pick(r, branches.filter((x) => x !== b1));
    const q = pick(r, [`branch = ${b1} AND grade = ${g1}`, `branch = ${b1} OR grade = ${g1}`, `NOT branch = ${b1} AND grade = ${g1}`, `(branch = ${b1} OR branch = ${b2}) AND grade = ${g1}`]);
    const out = solveBitmapIndex(parseBitmapIndex(`branch: ${branch.join(' ')}`, `grade: ${grade.join(' ')}`, q).values!);
    const table = [`branch: ${branch.join(' ')}`, `grade: ${grade.join(' ')}`];
    const kind = pick(r, ['bitmap', 'bitmap', 'size'] as const);
    if (kind === 'size') {
      return {
        prompt: [`A table of ${rows} rows has these two columns (row 1 first):`, ...table, 'A bitmap index is built on each column.'],
        ask: 'Total bits in both bitmap indexes',
        kind: 'number',
        value: out.indexBits,
        tolerance: 0,
        answer: String(out.indexBits),
        hint: 'Each distinct value of a column gets one bitmap with one bit per row.',
        working: [`branch has ${out.index[0].values.length} values and grade has ${out.index[1].values.length}.`, `${rows} × (${out.index[0].values.length} + ${out.index[1].values.length}) = ${out.indexBits} bits.`],
      };
    }
    return {
      prompt: [`A table of ${rows} rows has these two columns (row 1 first):`, ...table, `Using bitmap indexes on both columns, find the result bitmap of ${out.queryText}.`],
      ask: 'Result bitmap, 8 bits with row 1 first',
      kind: 'text',
      answer: out.result,
      hint: 'Write the bitmap of each value (1 where the row has it), then AND, OR or flip them bit by bit.',
      working: [...out.steps.map((x) => `${x.label}: ${x.bits}`), out.answer],
    };
  },
  sdt(r) {
    const nums = Array.from({ length: pick(r, [3, 4]) }, () => int(r, 1, 9));
    const ops = nums.slice(1).map(() => pick(r, ['+', '−', '*'] as const));
    let text = nums.map((n, i) => (i ? ` ${ops[i - 1]} ${n}` : String(n))).join('');
    if (pick(r, [true, false])) {
      const k = int(r, 0, nums.length - 2);
      const parts = text.split(' ');
      parts[2 * k] = `(${parts[2 * k]}`;
      parts[2 * k + 2] = `${parts[2 * k + 2]})`;
      text = parts.join(' ');
    }
    const out = solveSdt(parseSdt(text).values!);
    const intro = ['Grammar: E → E + T | E − T | T,  T → T * F | F,  F → ( E ) | num.', `Input: ${text}`];
    if (pick(r, ['value', 'postfix'] as const) === 'value') {
      return {
        prompt: [...intro, 'With E.val = E₁.val + T.val (or −), T.val = T₁.val × F.val and F.val = num.lexval, what is val at the root of the annotated parse tree?'],
        ask: 'E.val at the root',
        kind: 'number',
        value: out.value,
        tolerance: 0,
        answer: String(out.value),
        hint: '* is lower in the tree than + and −, so it is applied first; equal operators group from the left.',
        working: out.steps.map((x) => `${x.production}: ${x.rule}`),
      };
    }
    return {
      prompt: [...intro, 'The translation scheme prints num.lexval at F → num and prints each operator after both of its operands. What does it print?'],
      ask: 'The printed postfix, separated by spaces',
      kind: 'text',
      answer: out.postfix,
      hint: 'Walk the parse tree in post-order: a number prints itself, an operator prints once both sides are done.',
      working: out.steps.filter((x) => x.production === 'F → num' || x.production.includes(' * ') || x.production.includes(' + ') || x.production.includes(' − ')).map((x) => `${x.production}: printed so far ${x.printed}`),
    };
  },
  basiccomp(r) {
    const a = int(r, 1, 0x3ff);
    const b = int(r, 1, 0x3ff);
    const op = pick(r, ['ADD', 'ADD', 'AND'] as const);
    const extra = pick(r, [[], ['CMA'], ['INC'], ['CIL'], ['CMA', 'INC']] as const);
    const indirect = pick(r, [false, false, true]);
    const lines = ['ORG 100', 'CLE', 'LDA A', indirect ? `${op} PTR I` : `${op} B`, ...extra, 'HLT', `A, HEX ${bcHex(a)}`, `B, HEX ${bcHex(b)}`, ...(indirect ? [`PTR, HEX ${bcHex(0x105 + extra.length, 3)}`] : [])];
    const out = solveBasicComputer({ text: lines.join('\n') });
    const intro = ['A program for the basic computer (16-bit words, 12-bit addresses, accumulator AC and carry E):', lines.join('; ')];
    if (pick(r, ['ac', 'cycles'] as const) === 'ac') {
      return {
        prompt: [...intro, 'What is in AC when it halts?'],
        ask: 'AC in hex, 4 digits',
        kind: 'text',
        answer: bcHex(out.final.AC),
        hint: 'Follow the instructions in order: LDA loads, ADD adds (the carry goes to E), AND masks, CMA flips every bit, INC adds 1, CIL shifts left through E.',
        working: out.cycles.filter((c) => c.t >= 3 && (c.changed.includes('AC') || c.changed.includes('E'))).map((c) => `${c.rtl}: ${c.note}`),
      };
    }
    return {
      prompt: [...intro, 'Counting T0, T1, T2… of every instruction, how many clock cycles does it take up to and including HLT?'],
      ask: 'Clock cycles',
      kind: 'number',
      value: out.cycles.length,
      tolerance: 0,
      answer: String(out.cycles.length),
      hint: 'Register instructions take 4 cycles (T0–T3); AND, ADD and LDA take 6 (T0–T5), whether the address is direct or indirect.',
      working: [`${out.instructions} instructions: ${out.cycles.length} clock cycles in all.`],
    };
  },
  flywheel(r) {
    const n = pick(r, [4, 6] as const);
    const areas: number[] = [];
    for (let i = 0; i < n - 1; i++) areas.push((i % 2 ? -1 : 1) * int(r, 4, 20) * 50);
    let last = -areas.reduce((s, a) => s + a, 0);
    if (last === 0) {
      areas[0] = areas[0]! + 50;
      last = -50;
    }
    areas.push(last);
    const N = pick(r, [150, 200, 250, 300, 400, 600] as const);
    const csPercent = pick(r, [1, 2, 3, 4] as const);
    const R = pick(r, [0.5, 0.6, 0.75, 1] as const);
    const out = solveFlywheel({ N, areas, csPercent, R });
    const kind = pick(r, ['dE', 'I', 'mass'] as const);
    const value = kind === 'dE' ? out.dE : kind === 'I' ? out.I : out.mass;
    return {
      prompt: [
        `The areas between the turning moment curve of an engine and its mean resisting torque line, taken in order round one cycle, represent these energies in joules: ${areas.map(flywheelSigned).join(', ')}. The mean speed is ${N} rpm and the total fluctuation of speed must stay within ${csPercent}% of the mean.`,
        kind === 'dE' ? 'What is the maximum fluctuation of energy, in J?' : kind === 'I' ? 'What moment of inertia must the flywheel have, in kg·m²?' : `The flywheel is a rim of mean radius ${R} m (treat I = m·R²). What mass must it have, in kg?`,
      ],
      ask: kind === 'dE' ? 'ΔE (J)' : kind === 'I' ? 'I (kg·m²)' : 'm (kg)',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.005),
      answer: fmtFlywheel(value),
      hint:
        kind === 'dE'
          ? 'Start at A with energy 0, add the areas one by one and write the energy at each point. ΔE is the greatest minus the least.'
          : 'Find ΔE from the running energies, then I = ΔE/(ω²·Cs) with ω = 2πN/60 and Cs as a fraction.' + (kind === 'mass' ? ' For a rim, m = I/R².' : ''),
      working: [`Energies relative to A: ${out.points.map((p) => `${p.name} ${flywheelSigned(p.energy)}`).join(', ')} J.`, out.answer],
    };
  },
  fmmod(r) {
    const beta = pick(r, [0.5, 1, 2, 2.5, 3, 4, 5, 6] as const);
    const fm = pick(r, [2, 3, 5, 10, 15] as const);
    const df = beta * fm;
    const fc = pick(r, [1000, 5000, 100000] as const);
    const out = solveFmMod({ df, fm, fc, ac: 10 });
    const kind = pick(r, ['beta', 'carson', 'nsig', 'bw1', 'carrier'] as const);
    const value = kind === 'beta' ? out.beta : kind === 'carson' ? out.carson : kind === 'nsig' ? out.nSig : kind === 'bw1' ? out.bw1 : out.carrierShare * 100;
    return {
      prompt: [
        `A ${fc} kHz carrier of amplitude 10 V is frequency modulated by a ${fm} kHz tone, giving a peak frequency deviation of ${df} kHz.`,
        kind === 'beta'
          ? 'What is the modulation index β?'
          : kind === 'carson'
            ? "What bandwidth does Carson's rule give, in kHz?"
            : kind === 'nsig'
              ? 'Counting side frequencies with |Jn(β)| ≥ 0.01 as significant, how many pairs are significant (the highest n)?'
              : kind === 'bw1'
                ? 'Keeping only side frequencies with |Jn(β)| ≥ 0.01, what is the bandwidth in kHz?'
                : 'What percentage of the total power stays in the carrier?',
      ],
      ask: kind === 'beta' ? 'β' : kind === 'carson' ? 'B (kHz)' : kind === 'nsig' ? 'highest n' : kind === 'bw1' ? 'B (kHz)' : 'carrier power (%)',
      kind: 'number',
      value,
      tolerance: kind === 'carrier' ? Math.max(0.005, value * 0.01) : Math.max(0.01, Math.abs(value) * 0.005),
      answer: fmtFm(value),
      hint:
        kind === 'beta'
          ? 'β = Δf / fm.'
          : kind === 'carson'
            ? 'B ≈ 2(Δf + fm).'
            : kind === 'carrier'
              ? 'The carrier amplitude is Ac·J0(β), so its share of the power is J0(β)².'
              : 'Find β = Δf/fm, then look along a Bessel table for the last n with |Jn(β)| ≥ 0.01.' + (kind === 'bw1' ? ' The bandwidth is 2·n·fm.' : ''),
      working: [`J0…J${out.nSig + 1}(${fmtFm(out.beta)}) = ${out.lines.slice(0, out.nSig + 2).map((l) => fmtFm(l.j)).join(', ')}.`, out.answer],
    };
  },
  maxsub(r) {
    const n = int(r, 7, 10);
    const a = Array.from({ length: n }, () => int(r, -9, 9));
    if (a.every((v) => v < 0)) a[int(r, 0, n - 1)] = int(r, 1, 9);
    const out = solveMaxSub({ a });
    const kind = pick(r, ['best', 'best', 'cur'] as const);
    const k = int(r, 2, n - 1);
    const value = kind === 'best' ? out.best : out.rows[k]!.cur;
    return {
      prompt: [
        `a = [${a.map(showMaxSub).join(', ')}] (0-based).`,
        kind === 'best' ? 'What is the largest sum of a non-empty contiguous subarray?' : `In Kadane's algorithm, what is the running sum cur after a[${k}], that is, the largest sum of a subarray ending at a[${k}]?`,
      ],
      ask: kind === 'best' ? 'largest sum' : `cur after a[${k}]`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: showMaxSub(value),
      hint: 'Scan left to right with cur = a[i] + max(cur, 0): keep the running sum while it is not negative, otherwise start again. The answer is the largest cur seen.',
      working: [`cur: ${out.rows.map((x) => showMaxSub(x.cur)).join(', ')}.`, out.answer],
    };
  },
  settling(r) {
    const cases = [
      { what: 'steel ball', rhoS: 7800, fluid: 'glycerine', rhoF: 1260, mu: 1.41, d: [1, 2, 3] },
      { what: 'glass bead', rhoS: 2500, fluid: 'castor oil', rhoF: 960, mu: 0.985, d: [2, 4, 5] },
      { what: 'sand grain', rhoS: 2650, fluid: 'water', rhoF: 1000, mu: 0.001, d: [0.02, 0.04, 0.05] },
      { what: 'aluminium ball', rhoS: 2700, fluid: 'glycerine', rhoF: 1260, mu: 1.41, d: [2, 3, 5] },
    ] as const;
    const c = pick(r, cases);
    const d = pick(r, c.d);
    const out = solveSettling({ d, rhoS: c.rhoS, rhoF: c.rhoF, mu: c.mu });
    const kind = pick(r, ['v', 'v', 're', 'mu'] as const);
    const vMeasured = Number((out.vStokes * 1000).toPrecision(3));
    const value = kind === 'v' ? out.vStokes * 1000 : kind === 're' ? out.reStokes : ((c.rhoS - c.rhoF) * 9.81 * (d / 1000) ** 2) / (18 * (vMeasured / 1000));
    return {
      prompt: [
        `A ${c.what} of diameter ${d} mm (density ${c.rhoS} kg/m³) settles in ${c.fluid} (density ${c.rhoF} kg/m³${kind === 'mu' ? '' : `, viscosity ${c.mu} Pa·s`}). Take g = 9.81 m/s².`,
        kind === 'v'
          ? "By Stokes' law, what is its terminal velocity, in mm/s?"
          : kind === 're'
            ? "Find its terminal velocity by Stokes' law. What is the Reynolds number ρf·v·d/μ at that speed?"
            : `It is timed falling at a steady ${vMeasured} mm/s. Using Stokes' law, what is the viscosity of the ${c.fluid}, in Pa·s?`,
      ],
      ask: kind === 'v' ? 'v (mm/s)' : kind === 're' ? 'Re' : 'μ (Pa·s)',
      kind: 'number',
      value,
      tolerance: Math.abs(value) * 0.005,
      answer: fmtSettling(value),
      hint: kind === 'mu' ? 'Rearrange Stokes: μ = (ρs − ρf)·g·d²/(18v), with d and v in metres.' : "v = (ρs − ρf)·g·d²/(18μ) with d in metres." + (kind === 're' ? ' Then Re = ρf·v·d/μ.' : ''),
      working: [`v = ${fmtSettling(out.vStokes)} m/s, Re = ${fmtSettling(out.reStokes)}.`, out.answer],
    };
  },
  barber(r) {
    const chairs = int(r, 1, 3);
    const n = int(r, 5, 7);
    const customers: { name: string; arrive: number; cut: number }[] = [];
    let t = 0;
    for (let i = 0; i < n; i++) {
      customers.push({ name: `C${i + 1}`, arrive: t, cut: int(r, 2, 6) });
      t += int(r, 0, 3);
    }
    const out = solveBarber({ chairs, customers });
    const served = out.outcomes.filter((o) => o.served);
    const kind = pick(r, ['away', 'finish', 'wait'] as const);
    const who = pick(r, served);
    const value = kind === 'away' ? out.turnedAway.length : kind === 'finish' ? who.finish! : who.wait!;
    return {
      prompt: [
        `A barber shop has one barber and ${chairs} waiting chair${chairs === 1 ? '' : 's'}. Customers (arrival minute/haircut minutes): ${customers.map((c) => `${c.name} ${c.arrive}/${c.cut}`).join(', ')}. A customer who finds every waiting chair taken leaves. If a haircut ends as someone arrives, the haircut ends first.`,
        kind === 'away' ? 'How many customers leave without a haircut?' : kind === 'finish' ? `At what minute does ${who.name}'s haircut end?` : `How many minutes does ${who.name} wait before the haircut starts?`,
      ],
      ask: kind === 'away' ? 'customers who leave' : kind === 'finish' ? `${who.name} ends at` : `${who.name} waits (min)`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: fmtBarber(value),
      hint: 'Go through the events in time order. When a haircut ends, the first waiting customer moves to the barber chair; an arrival takes a free waiting chair or leaves.',
      working: [out.events.map((e) => `${e.time}: ${e.note}`).join(' '), out.answer],
    };
  },
  fuzzy(r) {
    // low overlaps mid (M1 < L) and mid overlaps high (H < M2), so some x always has two memberships.
    const L = 10 * int(r, 3, 6);
    const M1 = 10 * int(r, 1, 2);
    const M2 = 10 * int(r, 8, 9);
    const H = 10 * int(r, 4, 7);
    const inputs: FuzzySet[] = [
      { name: 'low', pts: [0, 0, 0, L] },
      { name: 'mid', pts: [M1, 50, 50, M2] },
      { name: 'high', pts: [H, 100, 100, 100] },
    ];
    const outputs: FuzzySet[] = [
      { name: 'small', pts: [0, 0, 0, 4] },
      { name: 'medium', pts: [2, 5, 5, 8] },
      { name: 'large', pts: [6, 10, 10, 10] },
    ];
    const rules = [
      { from: 'low', to: 'small' },
      { from: 'mid', to: 'medium' },
      { from: 'high', to: 'large' },
    ];
    let x = int(r, 1, 19) * 5;
    let out = solveFuzzy({ x, inputs, outputs, rules });
    for (let tries = 0; tries < 20 && (out.centroid === null || out.mu.filter((m) => m.mu > 0).length < 2); tries++) {
      x = x >= 95 ? 5 : x + 5;
      out = solveFuzzy({ x, inputs, outputs, rules });
    }
    const kind = pick(r, ['mu', 'centroid', 'mom'] as const);
    const set = pick(r, out.mu.filter((m) => m.mu > 0));
    const tri = (s: FuzzySet) => (s.pts[1] === s.pts[2] ? `${s.pts[0]}/${s.pts[1]}/${s.pts[3]}` : s.pts.join('/'));
    const value = kind === 'mu' ? set.mu : kind === 'centroid' ? out.centroid! : out.mom!;
    return {
      prompt: [
        `A Mamdani fuzzy controller has input sets ${inputs.map((s) => `${s.name} ${tri(s)}`).join(', ')} (triangles a/b/c on 0 to 100) and output sets ${outputs.map((s) => `${s.name} ${tri(s)}`).join(', ')} (on 0 to 10). Rules: low → small, mid → medium, high → large; min clipping, max aggregation.`,
        kind === 'mu' ? `What is the membership of x = ${x} in ${set.name}?` : kind === 'centroid' ? `For x = ${x}, what is the centroid (centre of gravity) output?` : `For x = ${x}, what is the mean of maximum output?`,
      ],
      ask: kind === 'mu' ? `μ ${set.name}(${x})` : kind === 'centroid' ? 'centroid output' : 'mean of maximum',
      kind: 'number',
      value,
      tolerance: kind === 'mu' ? 0.005 : Math.max(0.01, Math.abs(value) * 0.01),
      answer: fmtFuzzy(value),
      hint:
        kind === 'mu'
          ? 'On a rising side μ = (x − a)/(b − a); on a falling side μ = (c − x)/(c − b).'
          : kind === 'centroid'
            ? 'Clip each output set at the strength of its rule, take the upper outline of the clipped shapes, then divide ∫y·μ(y) dy by ∫μ(y) dy.'
            : 'Find the highest clip level, then average the outputs over the flat top (or tops) at that level.',
      working: [`μ: ${out.mu.map((m) => `${m.name} ${fmtFuzzy(m.mu)}`).join(', ')}; area ${fmtFuzzy(out.area)}.`, out.answer],
    };
  },
  mannwhitney(r) {
    const nA = int(r, 4, 6);
    const nB = int(r, 4, 6);
    // distinct values, so there are no ties; sample B is shifted up a little on some draws
    const shift = int(r, 0, 12);
    const used = new Set<number>();
    const draw = (lo: number) => {
      let v = int(r, lo, lo + 30);
      while (used.has(v)) v++;
      used.add(v);
      return v;
    };
    const a = Array.from({ length: nA }, () => draw(10));
    const b = Array.from({ length: nB }, () => draw(10 + shift));
    const out = solveMann({ a, b, alpha: 0.05 });
    const kind = pick(r, ['u', 'u', 'ra', 'z'] as const);
    const value = kind === 'u' ? out.u : kind === 'ra' ? out.rA : out.z;
    return {
      prompt: [`Two independent samples: A = ${a.join(', ')} and B = ${b.join(', ')}.`, kind === 'u' ? 'Rank the pooled values from 1 (smallest). What is the Mann–Whitney statistic U = min(U_A, U_B)?' : kind === 'ra' ? 'Rank the pooled values from 1 (smallest). What is the rank sum R_A of sample A?' : 'Using the normal approximation with a continuity correction, z = (|U_A − nA·nB/2| − 0.5)/σ. What is z?'],
      ask: kind === 'u' ? 'U' : kind === 'ra' ? 'R_A' : 'z',
      kind: 'number',
      value,
      tolerance: kind === 'z' ? 0.01 : 0,
      answer: fmtMann(value),
      hint: kind === 'z' ? 'σ = √(nA·nB(nA + nB + 1)/12) when there are no ties; U_A = R_A − nA(nA + 1)/2.' : 'U_A = R_A − nA(nA + 1)/2 and U_B = nA·nB − U_A; U is the smaller of the two.',
      working: [`Ranks: ${out.pooled.map((p) => `${p.value}${p.group}→${fmtMann(p.rank)}`).join(', ')}. R_A = ${fmtMann(out.rA)}, R_B = ${fmtMann(out.rB)}, σ = ${fmtMann(out.sd)}.`, out.answer],
    };
  },
  recapture(r) {
    const nA = int(r, 6, 20);
    const nB = int(r, 6, 20);
    const c = int(r, 2, Math.min(nA, nB) - 1);
    const a = Array.from({ length: nA }, (_, i) => `D${i + 1}`);
    const b = [...a.slice(0, c), ...Array.from({ length: nB - c }, (_, i) => `D${nA + i + 1}`)];
    const out = solveRecap({ a, b });
    const kind = pick(r, ['n', 'left', 'chapman'] as const);
    const value = kind === 'n' ? out.lincoln! : kind === 'left' ? out.remaining : out.chapman;
    return {
      prompt: [`In a code inspection, reviewer A finds ${nA} defects and reviewer B, working independently, finds ${nB}. ${c} of the defects were found by both.`, kind === 'n' ? 'Using the Lincoln–Petersen capture–recapture estimate, how many defects does the code contain in all?' : kind === 'left' ? 'Using the Lincoln–Petersen estimate, about how many defects did neither reviewer find?' : "What is Chapman's estimate (a + 1)(b + 1)/(c + 1) − 1 of the total defects?"],
      ask: kind === 'n' ? 'total defects N' : kind === 'left' ? 'defects still hidden' : 'Chapman N',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, Math.abs(value) * 0.005),
      answer: fmtRecap(value),
      hint: kind === 'chapman' ? 'Add 1 to each count: (a + 1)(b + 1)/(c + 1), then subtract 1.' : 'N ≈ a·b/c' + (kind === 'left' ? '; the defects found so far are a + b − c, so the rest is N − (a + b − c).' : '.'),
      working: [`a = ${nA}, b = ${nB}, c = ${c}; found ${out.found}.`, out.answer],
    };
  },
  josephus(r) {
    const kind = pick(r, ['survivor', 'closed', 'nth'] as const);
    const n = kind === 'closed' ? int(r, 20, 60) : int(r, 5, 12);
    const k = kind === 'closed' ? 2 : int(r, 2, 5);
    const out = solveJosephus({ n, k });
    const j = int(r, 2, Math.min(5, n - 1));
    const value = kind === 'nth' ? out.order[j - 1]! : out.survivor;
    const ord = (m: number) => `${m}${m === 1 ? 'st' : m === 2 ? 'nd' : m === 3 ? 'rd' : 'th'}`;
    return {
      prompt: [`${n} people stand in a circle numbered 1 to ${n}. Counting starts at person 1 (who counts as 1), and every ${ord(k)} person still in the circle leaves; counting goes on from the next person.`, kind === 'nth' ? `Who is the ${ord(j)} person to leave?` : 'Who is the last person left?'],
      ask: kind === 'nth' ? `${ord(j)} to leave` : 'survivor',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: kind === 'closed' ? 'For k = 2 write n = 2^p + L with L < 2^p; the survivor is 2L + 1.' : kind === 'nth' ? 'Count round the circle, skipping people who have already left.' : 'Use J(1) = 0, J(m) = (J(m − 1) + k) mod m, and add 1 at the end; or simulate the circle.',
      working: [`Order: ${out.order.join(', ')}; survivor ${out.survivor}.`, out.answer],
    };
  },
  fixedpt(r) {
    // Rearrangements that contract near their root, so x = g(x) always converges here.
    const kind = pick(r, ['cbrt', 'cos', 'exp', 'linear'] as const);
    let g: string;
    let x0: number;
    if (kind === 'cbrt') {
      const p = int(r, 1, 3);
      const q = int(r, 3, 9);
      g = `(${p}x + ${q})^(1/3)`;
      // x₀ = 2 is already the root when 2p + q = 8, so start at 1 then.
      x0 = 2 * p + q === 8 ? 1 : 2;
    } else if (kind === 'cos') {
      const a = pick(r, [0.5, 0.8, 1] as const);
      const c = pick(r, [0, 0.5, 1] as const);
      g = c ? `${a}cos(x) + ${c}` : `${a}cos(x)`;
      x0 = int(r, 0, 2);
    } else if (kind === 'exp') {
      const k = pick(r, [1, 2] as const);
      g = k === 1 ? 'exp(−x)' : 'exp(−x/2)';
      x0 = pick(r, [0, 0.5, 1] as const);
    } else {
      const k = pick(r, [0.2, 0.25, 0.4, 0.5, -0.5, -0.25] as const);
      const c = int(r, 1, 6);
      g = `${c} ${k < 0 ? '−' : '+'} ${Math.abs(k)}x`;
      x0 = 0;
    }
    const out = solveFixedPoint(parseFixedPoint(g, String(x0), '0.000001', '50').values!);
    const ask = pick(r, ['root', 'x2'] as const);
    const raw = ask === 'root' ? out.last : out.rows[1]!.gx;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`Solve x = g(x) with g(x) = ${g} by fixed-point iteration, xₙ₊₁ = g(xₙ), starting from x₀ = ${x0} (angles in radians).`],
      ask: ask === 'root' ? 'The fixed point x* (4 significant figures)' : 'x₂ = g(g(x₀)) (4 significant figures)',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.002),
      answer: showContRv(value),
      hint: ask === 'root' ? 'Keep applying g until two values agree to 4 significant figures; |g′(x)| < 1 near the root, so the values close in.' : 'Work out x₁ = g(x₀), then x₂ = g(x₁), with your calculator in radians.',
      working: out.lines,
    };
  },
  pathvec(r) {
    const nets = [
      { links: ['O A', 'A B', 'A C', 'B C', 'B D', 'C D'], fails: ['O A', 'A B', 'B D'] },
      { links: ['O A', 'O B', 'A C', 'B D', 'C E', 'D E'], fails: ['O A', 'O B', 'C E'] },
      { links: ['O A', 'A B', 'A C', 'B C'], fails: ['O A', 'A B'] },
      { links: ['O A', 'O B', 'A C', 'B C', 'C D', 'B D'], fails: ['O B', 'B C', 'A C'] },
    ] as const;
    const net = pick(r, nets);
    const fail = pick(r, net.fails);
    const out = solvePathVector(parsePathVector({ links: net.links.join('\n'), origin: 'O', change: `${fail} fail` }).values!);
    const setup = `ASes are linked as ${net.links.map((l) => l.replace(' ', '–')).join(', ')}. AS O announces a prefix. Every AS picks the shortest AS path among its neighbours’ advertisements and rejects any path that already contains its own name; ties keep the current next hop, else the neighbour whose name sorts first. The paths have settled. Then the link ${fail.replace(' ', '–')} fails.`;
    const kind = pick(r, ['rounds', 'changes', 'hops'] as const);
    const working = [`Before: ${out.nodes.map((_, i) => showPath(out.nodes, out.before.paths[i]!)).join(', ')}.`, ...out.rounds.slice(1).map((x) => x.note)];
    if (kind === 'hops') {
      const cand = out.nodes.filter((n) => n !== 'O');
      const who = pick(r, cand);
      const p = out.rounds.at(-1)!.paths[out.nodes.indexOf(who)];
      const v = p ? p.length - 1 : 0;
      return {
        prompt: [setup, `All ASes update together once per round. When the paths settle again, how many AS hops long is ${who}’s path to O? (Type 0 if ${who} has no route.)`],
        ask: `AS hops on ${who}’s final path`,
        kind: 'number',
        value: v,
        tolerance: 0,
        answer: String(v),
        hint: 'Once things settle, each AS uses a shortest remaining path to O; if O can no longer be reached at all, the AS has no route.',
        working,
      };
    }
    const v = kind === 'rounds' ? out.settleRounds : out.pathChanges;
    return {
      prompt: [setup, kind === 'rounds' ? 'All ASes update together once per round from their neighbours’ last advertisements. After how many rounds do the paths stop changing?' : 'All ASes update together once per round. Counting every AS each time its path changes (including to “no route”), how many path changes happen in total?'],
      ask: kind === 'rounds' ? 'Number of rounds' : 'Total path changes',
      kind: 'number',
      value: v,
      tolerance: 0,
      answer: String(v),
      hint: 'Round 1: only the two ends of the failed link notice. Each later round, an AS picks from what its neighbours said in the round before, which may still be an old path through the failed link.',
      working,
    };
  },
  blockopt(r) {
    const k1 = int(r, 2, 9);
    const k2 = int(r, 2, 6);
    const ident = pick(r, ['d * 1', 'd + 0', 'd - 0', 'd / 1'] as const);
    const live = pick(r, [['y'], ['y', 'd'], ['y', 'b'], ['y', 'a']] as const);
    const code = [`a = ${k1}`, `b = a * ${k2}`, 'c = b + x', 'd = c', `e = ${ident}`, 'y = e + a'];
    const out = solveBlockOpt(parseBlockOpt({ code: code.join('\n'), liveOut: live.join(' ') }).values!);
    const kind = pick(r, ['left', 'dead', 'const'] as const);
    const prompt = [`Optimise this basic block with constant propagation, constant folding, copy propagation, algebraic simplification and dead-code elimination. Live at exit: ${live.join(', ')}.`, ...code.map((l, i) => `${i + 1}. ${l.replace(' - ', ' − ')}`)];
    const working = [...out.steps.slice(1).map((x) => x.note), `Result: ${out.final.map(showBlockInstr).join('; ')}.`];
    if (kind === 'const') {
      return {
        prompt: [...prompt, 'After optimising, line 3 reads c = N + x. What is N?'],
        ask: 'N',
        kind: 'number',
        value: k1 * k2,
        tolerance: 0,
        answer: String(k1 * k2),
        hint: 'a is a constant, so b = a * k is folded to a constant, which is then propagated into line 3.',
        working,
      };
    }
    const v = kind === 'left' ? out.final.length : out.counts['dead code'];
    return {
      prompt: [...prompt, kind === 'left' ? 'How many instructions are left after optimising?' : 'How many assignments are removed as dead code?'],
      ask: kind === 'left' ? 'Instructions left' : 'Dead assignments removed',
      kind: 'number',
      value: v,
      tolerance: 0,
      answer: String(v),
      hint: 'First propagate and fold from the top down; then go from the bottom up and remove every assignment whose value is not used later and is not live at exit.',
      working,
    };
  },
  barrel(r) {
    const kind = pick(r, ['word', 'word', 'value', 'muxes'] as const);
    if (kind === 'muxes') {
      const n = pick(r, [8, 16, 32, 64] as const);
      const k = Math.log2(n);
      return {
        prompt: [`A barrel shifter for ${n}-bit words is built from stages of 2-to-1 multiplexers, one stage for each bit of the shift amount.`, 'How many 2-to-1 multiplexers does it need in all?'],
        ask: 'Number of multiplexers',
        kind: 'number',
        value: n * k,
        tolerance: 0,
        answer: String(n * k),
        hint: `The shift amount 0 … ${n - 1} has log₂ ${n} bits, so there are that many stages, each with one multiplexer per bit of the word.`,
        working: [`Stages: log₂ ${n} = ${k}.`, `Multiplexers: ${n} × ${k} = ${n * k}.`],
      };
    }
    const mode = pick(r, kind === 'value' ? (['lsl', 'lsr', 'asr'] as const) : (['lsl', 'lsr', 'asr', 'rol', 'ror'] as const));
    const word = Array.from({ length: 8 }, (_, i) => (i === 0 && mode === 'asr' ? '1' : String(int(r, 0, 1)))).join('');
    const amount = int(r, 1, kind === 'value' && mode === 'lsl' ? 3 : 6);
    const out = solveBarrel(parseBarrel({ word, amount: String(amount), mode }).values!);
    const name = BARREL_MODES.find((m) => m.id === mode)!.name.toLowerCase();
    const prompt = [`An 8-bit barrel shifter does a ${name} shift of ${word} by ${amount}.`];
    const working = [...out.stages.map((x) => x.note), out.meaning];
    if (kind === 'value') {
      const signed = mode === 'asr';
      const v = signed ? out.signedOut : out.unsignedOut;
      return {
        prompt: [...prompt, signed ? 'Read the result as a signed (two’s complement) number. What is it in decimal?' : 'Read the result as an unsigned number. What is it in decimal?'],
        ask: signed ? 'Signed result in decimal' : 'Unsigned result in decimal',
        kind: 'number',
        value: v,
        tolerance: 0,
        answer: String(v),
        hint: signed ? 'An arithmetic right shift by k divides by 2^k and rounds down (towards −∞).' : mode === 'lsl' ? 'A left shift by k multiplies by 2^k, keeping only the low 8 bits.' : 'A logical right shift by k divides by 2^k and rounds down.',
        working,
      };
    }
    return {
      prompt: [...prompt, 'What 8-bit word comes out?'],
      ask: 'The 8-bit result',
      kind: 'text',
      answer: out.out.join(''),
      hint: mode === 'rol' || mode === 'ror' ? 'Bits that leave one end come back in at the other.' : mode === 'asr' ? 'Bits move right; copies of the sign bit come in on the left.' : 'Bits that leave the word are lost and 0s come in.',
      working,
    };
  },
  wattmeter(r) {
    const kind = pick(r, ['w1', 'w2', 'pf', 'pf', 'p'] as const);
    if (kind === 'pf') {
      const vl = pick(r, [400, 415, 440] as const);
      const w1 = int(r, 4, 20) * 500;
      // W1 ≥ 2000 W and |W2| ≤ 1750 W: a lagging load with positive total power.
      const lo = pick(r, [1, -1] as const) * int(r, 1, 7) * 250;
      const out = solveWattmeter({ mode: 'readings', vl, w1, w2: lo });
      return {
        prompt: [`Two wattmeters measure the power of a balanced three-phase load on a ${vl} V supply. They read W1 = ${w1} W and W2 = ${String(lo).replace('-', '−')} W${lo < 0 ? ' (W2 was read after reversing its current coil)' : ''}.`, 'What is the power factor of the load?'],
        ask: 'Power factor',
        kind: 'number',
        value: out.pf,
        tolerance: 0.003,
        answer: out.pf.toFixed(4),
        hint: 'tan φ = √3 × (W1 − W2) / (W1 + W2), then the power factor is cos φ. Keep the sign of a negative reading.',
        working: [out.steps[0]!, out.steps[1]!, out.steps[2]!],
      };
    }
    const vl = pick(r, [400, 415, 440] as const);
    const il = int(r, 5, 40);
    const pf = pick(r, [0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95] as const);
    const nature = pick(r, ['lagging', 'lagging', 'leading'] as const);
    const out = solveWattmeter({ mode: 'load', vl, il, pf, nature });
    const value = (kind === 'w1' ? out.w1 : kind === 'w2' ? out.w2 : out.p) / 1000;
    const asked = {
      w1: { line: 'What does wattmeter W1 read, in kilowatts? Give a negative answer if it reads backwards.', ask: 'W1 (kW)' },
      w2: { line: 'What does wattmeter W2 read, in kilowatts? Give a negative answer if it reads backwards.', ask: 'W2 (kW)' },
      p: { line: 'What is the total power W1 + W2, in kilowatts?', ask: 'Total power (kW)' },
    }[kind];
    return {
      prompt: [`A balanced three-phase load takes ${il} A from a ${vl} V supply at a power factor of ${pf} ${nature}. Its power is measured by two wattmeters: W1 in line R and W2 in line Y, both voltage coils returned to line B (phase sequence RYB).`, asked.line],
      ask: asked.ask,
      kind: 'number',
      value,
      tolerance: Math.max(0.005, Math.abs(value) * 0.006),
      answer: String(Number(value.toPrecision(4))),
      hint: 'W1 = VL × IL × cos(30° − φ) and W2 = VL × IL × cos(30° + φ), with φ positive for a lagging load and negative for a leading one.',
      working: kind === 'p' ? [out.steps[0]!, out.steps[3]!] : [out.steps[0]!, out.steps[kind === 'w1' ? 1 : 2]!, `So ${kind === 'w1' ? 'W1' : 'W2'} = ${wattmeterPower(kind === 'w1' ? out.w1 : out.w2, 'W')}.`],
    };
  },
  superkey(r) {
    const letters = 'ABCDEFG';
    const n = int(r, 4, 7);
    const attrs = letters.slice(0, n);
    // Keys of one or two attributes, none inside another.
    let keys: string[] = [];
    for (let tries = 0; keys.length === 0 && tries < 50; tries++) {
      const want = int(r, 1, 3);
      const cand: string[] = [];
      for (let k = 0; k < want; k++) {
        const size = int(r, 1, 2);
        const picked = [...attrs].filter(() => r() < 0.5).slice(0, size);
        if (picked.length) cand.push(picked.join(''));
      }
      const p = parseSuperkeys(attrs, cand.join(', '));
      if (p.values) keys = p.values.keys.map((k) => k.join(''));
    }
    if (!keys.length) keys = [attrs[0]!];
    const out = solveSuperkeys(parseSuperkeys(attrs, keys.join(', ')).values!);
    return {
      prompt: [`A relation R(${[...attrs].join(', ')}) has ${keys.length === 1 ? 'one candidate key' : `${keys.length} candidate keys`}: ${keys.join(', ')}.`, 'How many superkeys does R have?'],
      ask: 'Number of superkeys',
      kind: 'number',
      value: out.total,
      tolerance: 0,
      answer: String(out.total),
      hint: 'A superkey is any set that contains a candidate key. One key of k attributes gives 2^(n − k) sets; for several keys add the single keys, subtract each pair (the union of their attributes), add each triple…',
      working: [...out.terms.map((t) => `${t.sign > 0 ? '+' : '−'} sets containing ${t.keys.join(' and ')} (${t.union}): 2^(${n} − ${t.union.length}) = ${t.count}`), `${out.sum}.`],
    };
  },
  interrupts(r) {
    const chain = ['DISK', 'NET', 'KBD'];
    const mode = pick(r, ['nested', 'nonnested'] as const);
    const order = [...chain].sort(() => r() - 0.5);
    let t = 0;
    const reqs = order.map((d) => {
      const q = `${d}@${t}+${int(r, 2, 5)}`;
      t += int(r, 1, 2);
      return q;
    });
    const out = solveInterrupts(parseInterrupts(chain.join(' '), reqs.join(', '), mode).values!);
    const target = pick(r, out.served);
    const kind = pick(r, ['finish', 'wait'] as const);
    const value = kind === 'finish' ? target.finish : target.wait;
    return {
      prompt: [
        `Three devices share a daisy chain, highest priority first: ${chain.join(', ')}. Interrupts are ${mode === 'nested' ? 'nested: a higher-priority request interrupts a running routine' : 'not nested: they stay disabled while a routine runs'}.`,
        `Requests (device@arrival+routine length): ${reqs.join(', ')}. Saving and restoring state takes no time.`,
        kind === 'finish' ? `At what time does ${target.label}'s routine finish?` : `How long does ${target.label} wait before its routine starts?`,
      ],
      ask: kind === 'finish' ? `Finish time of ${target.label}` : `Waiting time of ${target.label}`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: mode === 'nested' ? 'At each time, the highest-priority request that has arrived runs; an interrupted routine waits on the stack and resumes later.' : 'A routine always runs to the end; when it returns, the highest-priority waiting request goes next.',
      working: [`Order of running, one time unit each: ${out.rows.map((x) => x.running).join(' ')}.`, ...out.served.map((s) => `${s.label}: starts at ${s.start}, finishes at ${s.finish}, waited ${s.wait}.`)],
    };
  },
  bearing(r) {
    const kind = pick(r, ['ball', 'ball', 'roller'] as const);
    const C = pick(r, [20, 25, 30, 35, 40, 50, 60] as const);
    const Fr = pick(r, [2, 2.5, 3, 4, 5] as const);
    const combined = kind === 'ball' && r() < 0.5;
    const Fa = combined ? pick(r, [0.5, 1, 1.5] as const) : 0;
    const X = combined ? 0.56 : 1;
    const Y = combined ? pick(r, [1.2, 1.4, 1.6] as const) : 0;
    const N = pick(r, [500, 720, 960, 1000, 1440] as const);
    const Lreq = pick(r, [5000, 10000, 20000] as const);
    const out = solveBearing({ kind, C, Fr, Fa, X, Y, N, R: 90, Lreq });
    const ask = pick(r, ['P', 'L10', 'hours', 'Creq'] as const);
    const value = ask === 'P' ? out.P : ask === 'L10' ? out.L10 : ask === 'hours' ? out.Lh : out.Creq;
    const loads = combined ? `a radial load of ${Fr} kN and an axial load of ${Fa} kN (X = ${X}, Y = ${Y})` : `a radial load of ${Fr} kN only`;
    const pText = kind === 'ball' ? '3' : '10/3';
    return {
      prompt: [
        `A ${kind} bearing with a basic dynamic load rating C = ${C} kN carries ${loads} at ${N} rpm. Use the 90% reliability rating life.`,
        ask === 'P'
          ? 'What is the equivalent dynamic load P, in kN?'
          : ask === 'L10'
            ? 'What is the basic rating life L10, in million revolutions?'
            : ask === 'hours'
              ? 'What is the rating life in hours?'
              : `What dynamic load rating C would give a life of ${Lreq} hours at this load and speed, in kN?`,
      ],
      ask: ask === 'P' ? 'P (kN)' : ask === 'L10' ? 'L10 (million revolutions)' : ask === 'hours' ? 'Life (hours)' : 'C needed (kN)',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.005),
      answer: fmtBearing(value),
      hint:
        ask === 'P'
          ? 'P = X·Fr + Y·Fa.'
          : ask === 'L10'
            ? `P = X·Fr + Y·Fa, then L10 = (C/P)^${pText} million revolutions.`
            : ask === 'hours'
              ? `L10 = (C/P)^${pText} million revolutions; hours = L10 × 10⁶ / (60 × N).`
              : `Life needed in million revolutions = hours × 60 × N / 10⁶; then C = P × (that life)^(1/${pText}).`,
      working: [`P = ${fmtBearing(out.P)} kN, C/P = ${fmtBearing(out.ratio)}.`, out.answer],
    };
  },
  nqueens(r) {
    const kind = pick(r, ['safe', 'first', 'placed'] as const);
    if (kind === 'safe') {
      const n = int(r, 6, 8);
      const m = int(r, 2, 3);
      // A random safe partial board, built row by row.
      const cols: number[] = [];
      while (cols.length < m) {
        const row = cols.length;
        const ok = Array.from({ length: n }, (_, c) => c).filter((c) => cols.every((q, i) => q !== c && Math.abs(q - c) !== row - i));
        if (!ok.length) {
          cols.length = 0;
          continue;
        }
        cols.push(pick(r, ok));
      }
      const safeCols = Array.from({ length: n }, (_, c) => c).filter((c) => cols.every((q, i) => q !== c && Math.abs(q - c) !== m - i));
      const value = safeCols.length;
      return {
        prompt: [`On a board with ${n} rows and ${n} columns, queens stand in ${cols.map((c, i) => `row ${i + 1}, column ${c + 1}`).join('; ')}.`, `How many columns of row ${m + 1} are safe (not in a queen's column or diagonal)?`],
        ask: 'Safe columns',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: `A queen in row i, column q attacks row ${m + 1} in column q and in columns q ± (${m + 1} − i).`,
        working: [value ? `Safe columns: ${safeCols.map((c) => c + 1).join(', ')}.` : 'Every column is attacked, so the search would backtrack here.'],
      };
    }
    const n = kind === 'placed' ? int(r, 4, 6) : int(r, 4, 8);
    const out = solveNQueens({ n, k: 1 });
    const j = int(r, 1, n);
    const value = kind === 'placed' ? out.placed : out.solution[j - 1]!;
    return {
      prompt: [
        `Backtracking fills the ${n} × ${n} board row by row from the top, trying the leftmost safe column first and lifting the queen above when a row has no safe column.`,
        kind === 'placed' ? 'How many times is a queen placed (counting the ones lifted again) up to and including the first solution?' : `In the first solution found, which column holds the queen of row ${j}?`,
      ],
      ask: kind === 'placed' ? 'Queens placed' : `Column in row ${j}`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Trace the search: place, check the next row, and backtrack whenever every column of a row is attacked.',
      working: [`First solution: columns ${out.solution.join(' ')}, reached after placing ${out.placed} queens and lifting ${out.lifted}.`],
    };
  },
  doubleint(r) {
    const kind = pick(r, ['value', 'area', 'centroid'] as const);
    if (kind === 'value') {
      const p = int(r, 0, 2);
      const q = int(r, 0, 2);
      const k = int(r, 1, 6);
      const a = int(r, 1, 3);
      const tri = r() < 0.5;
      const pw = (v: string, e: number) => (e === 0 ? '' : e === 1 ? v : `${v}^${e}`);
      const f = [k === 1 && (p || q) ? '' : String(k), pw('x', p), pw('y', q)].filter(Boolean).join('·');
      const out = solveDoubleInt(parseDoubleInt(f.replace(/·/g, '*'), 'dydx', '0', String(a), '0', tri ? 'x' : String(a)).values!);
      return {
        prompt: [`Evaluate the double integral of f(x, y) = ${f} with x from 0 to ${a} and y from 0 to ${tri ? 'x' : a} (inner integral in y).`],
        ask: '∬ f dA',
        kind: 'number',
        value: out.value,
        tolerance: Math.max(0.002, Math.abs(out.value) * 0.005),
        answer: fmtDoubleInt(out.value),
        hint: 'Integrate in y first, treating x as a constant and putting in the y limits; then integrate the result in x.',
        working: [`Inner integrals along strips at x = ${out.strips.map((s) => fmtDoubleInt(s.t)).join(', ')}: ${out.strips.map((s) => fmtDoubleInt(s.inner)).join(', ')}.`, out.answer],
      };
    }
    const n = int(r, 1, 2);
    const m = n + int(r, 1, 2);
    const lowerTxt = `x^${m}`;
    const upperTxt = n === 1 ? 'x' : `x^${n}`;
    const out = solveDoubleInt(parseDoubleInt('1', 'dydx', '0', '1', lowerTxt, upperTxt).values!);
    const which = kind === 'area' ? 'area' : pick(r, ['cx', 'cy'] as const);
    const value = which === 'area' ? out.area : which === 'cx' ? out.cx : out.cy;
    return {
      prompt: [`A region lies between y = ${lowerTxt} (below) and y = ${upperTxt} (above) for x from 0 to 1.`, which === 'area' ? 'What is its area?' : `What is the ${which === 'cx' ? 'x' : 'y'} coordinate of its centroid?`],
      ask: which === 'area' ? 'Area' : which === 'cx' ? 'x̄' : 'ȳ',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.005),
      answer: fmtDoubleInt(value),
      hint: which === 'area' ? 'Area = ∫ from 0 to 1 of (upper − lower) dx.' : which === 'cx' ? 'x̄ = ∬ x dA / area: integrate x·(upper − lower) over x, then divide by the area.' : 'ȳ = ∬ y dA / area: the inner integral of y is (upper² − lower²)/2; integrate over x and divide by the area.',
      working: [`Area = ${fmtDoubleInt(out.area)}, centroid (${fmtDoubleInt(out.cx)}, ${fmtDoubleInt(out.cy)}).`],
    };
  },
  filealloc(r) {
    const kind = pick(r, ['start', 'block', 'free'] as const);
    for (;;) {
      const used = Array.from({ length: 16 }, (_, i) => i).filter(() => r() < 0.35);
      const usedText = used.join(', ');
      if (kind === 'start') {
        const size = int(r, 2, 4);
        const out = solveFileAlloc(parseFileAlloc('contiguous', '16', usedText, `A:${size}`, '').values!);
        const p = out.placed[0]!;
        if (!p.ok) continue;
        return {
          prompt: [`A disk has blocks 0 to 15. ${used.length ? `Block${used.length === 1 ? '' : 's'} ${usedText} ${used.length === 1 ? 'is' : 'are'} in use.` : 'No block is in use yet.'}`, `With contiguous allocation (first fit), file A needs ${size} blocks in a row. At which block does it start?`],
          ask: 'Start block',
          kind: 'number',
          value: p.data[0]!,
          tolerance: 0,
          answer: String(p.data[0]),
          hint: 'Scan from block 0 for the first run of free blocks at least as long as the file.',
          working: [p.note],
        };
      }
      if (kind === 'block') {
        const size = int(r, 3, 5);
        const k = int(r, 2, size);
        const out = solveFileAlloc(parseFileAlloc('linked', '16', usedText, `A:${size}`, `A ${k}`).values!);
        const p = out.placed[0]!;
        if (!p.ok) continue;
        return {
          prompt: [`A disk has blocks 0 to 15. ${used.length ? `Block${used.length === 1 ? '' : 's'} ${usedText} ${used.length === 1 ? 'is' : 'are'} in use.` : 'No block is in use yet.'}`, `File A of ${size} blocks is stored with linked allocation, taking the lowest free blocks in order. Which disk block holds block ${k} of A?`],
          ask: `Disk block for block ${k}`,
          kind: 'number',
          value: p.data[k - 1]!,
          tolerance: 0,
          answer: String(p.data[k - 1]),
          hint: 'List the free blocks from 0 upwards; the file takes the first ones in order, each pointing to the next.',
          working: [p.note, out.answer],
        };
      }
      const a = int(r, 1, 4);
      const b = int(r, 1, 4);
      const out = solveFileAlloc(parseFileAlloc('indexed', '16', usedText, `A:${a} B:${b}`, '').values!);
      if (!out.placed.every((p) => p.ok)) continue;
      return {
        prompt: [`A disk has blocks 0 to 15. ${used.length ? `Block${used.length === 1 ? '' : 's'} ${usedText} ${used.length === 1 ? 'is' : 'are'} in use.` : 'No block is in use yet.'}`, `Files A (${a} data blocks) and B (${b} data blocks) are stored with indexed allocation. How many blocks are still free?`],
        ask: 'Free blocks',
        kind: 'number',
        value: out.freeLeft,
        tolerance: 0,
        answer: String(out.freeLeft),
        hint: 'Each file uses its data blocks plus one index block.',
        working: [...out.placed.map((p) => p.note), out.answer],
      };
    }
  },
  cutvertex(r) {
    const n = int(r, 5, 7);
    const names = 'ABCDEFG'.slice(0, n).split('');
    const pairs = new Set<string>();
    // A random tree, then a few extra edges that make cycles.
    for (let i = 1; i < n; i++) pairs.add(`${names[int(r, 0, i - 1)]}-${names[i]}`);
    const extra = int(r, 1, 3);
    for (let t = 0; t < 12 && pairs.size < n - 1 + extra; t++) {
      const a = int(r, 0, n - 1);
      const b = int(r, 0, n - 1);
      if (a === b) continue;
      const [x, y] = a < b ? [a, b] : [b, a];
      pairs.add(`${names[x]}-${names[y]}`);
    }
    const edgesText = [...pairs].join(' ');
    const out = solveCutVertices(parseCutVertices(edgesText, 'A').values!);
    const askCuts = pick(r, [true, false] as const);
    const value = askCuts ? out.cuts.length : out.bridges.length;
    return {
      prompt: [`An undirected graph has the edges ${[...pairs].join(', ')}.`, askCuts ? 'How many cut vertices (articulation points) does it have?' : 'How many bridges does it have?'],
      ask: askCuts ? 'Number of cut vertices' : 'Number of bridges',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: askCuts ? 'A vertex is a cut vertex if deleting it (and its edges) leaves more pieces. In a DFS: a non-root u with a child v where low(v) ≥ disc(u), or a root with two or more children.' : 'An edge is a bridge if deleting it leaves more pieces, that is, it lies on no cycle. In a DFS: a tree edge u–v with low(v) > disc(u).',
      working: out.lines,
    };
  },
  lumped(r) {
    const shape = pick(r, ['sphere', 'cylinder', 'plate'] as const);
    const mat = pick(r, [
      { name: 'copper', rho: 8933, c: 385, k: 401 },
      { name: 'aluminium', rho: 2700, c: 900, k: 237 },
      { name: 'steel', rho: 7850, c: 460, k: 45 },
    ] as const);
    const size = pick(r, [4, 6, 10, 12, 20] as const);
    const h = pick(r, [20, 40, 60, 100] as const);
    const cooling = pick(r, [true, false] as const);
    const ti = cooling ? pick(r, [150, 200, 300, 400] as const) : pick(r, [20, 25, 30] as const);
    const tinf = cooling ? pick(r, [20, 25, 30] as const) : pick(r, [150, 200, 300] as const);
    const target = Math.round((ti + tinf) / 2 + (cooling ? -1 : 1) * int(r, 0, 3) * 10);
    const t = pick(r, [30, 60, 90, 120, 180] as const);
    const out = solveLumped({ shape, size, rho: mat.rho, c: mat.c, k: mat.k, h, ti, tinf, t, target });
    const kind = pick(r, ['temp', 'time', 'tau'] as const);
    const value = Number((kind === 'temp' ? out.tempAt : kind === 'time' ? out.tTarget : out.tau).toPrecision(4));
    const sh = LUMPED_SHAPES[shape];
    return {
      prompt: [
        `${mat.name === 'aluminium' ? 'An' : 'A'} ${mat.name} ${sh.name} (${sh.size.split(' ')[0]} ${size} mm; ρ = ${mat.rho} kg/m³, c = ${mat.c} J/(kg·K), k = ${mat.k} W/(m·K)) at ${ti} °C is put in a fluid at ${tinf} °C with h = ${h} W/(m²·K).`,
        kind === 'temp' ? `Using the lumped model, what is its temperature after ${t} s?` : kind === 'time' ? `Using the lumped model, how long does it take to reach ${target} °C?` : 'What is its lumped time constant τ?',
      ],
      ask: kind === 'temp' ? 'Temperature in °C' : 'Time in s',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, Math.abs(value) * 0.003),
      answer: String(value),
      hint: `Lc = V/A = ${sh.lc}; τ = ρ·c·Lc/h; (T − T∞)/(Ti − T∞) = e^(−t/τ).`,
      working: kind === 'tau' ? out.lines.slice(0, 3) : kind === 'temp' ? out.lines.slice(0, 4) : out.lines.slice(0, 3).concat(out.lines[4]!),
    };
  },
  deltamod(r) {
    const am = pick(r, [0.5, 1, 1.5, 2, 4] as const);
    const fm = pick(r, [200, 500, 800, 1000, 2000] as const);
    const fs = pick(r, [16, 32, 40, 48, 64] as const);
    const step = pick(r, [0.05, 0.1, 0.2, 0.25, 0.5] as const);
    const out = solveDeltaMod({ am, fm, fs, step });
    const kind = pick(r, ['dmin', 'amax', 'snr'] as const);
    const value = Number((kind === 'dmin' ? out.stepMin : kind === 'amax' ? out.amMax : out.snrDb).toPrecision(4));
    return {
      prompt: [
        `A sine of amplitude ${am} V and frequency ${fm} Hz is delta modulated at fs = ${fs} kHz with step Δ = ${step} V.`,
        kind === 'dmin' ? 'What is the smallest step size that avoids slope overload?' : kind === 'amax' ? 'With this step, what is the largest sine amplitude that avoids slope overload?' : 'What is the best output SNR in dB (amplitude at the overload limit, filter bandwidth W = fm)?',
      ],
      ask: kind === 'snr' ? 'SNR in dB' : kind === 'dmin' ? 'Step in V' : 'Amplitude in V',
      kind: 'number',
      value,
      tolerance: kind === 'snr' ? 0.05 : Math.max(0.0005, Math.abs(value) * 0.003),
      answer: String(value),
      hint: kind === 'snr' ? 'SNR = 3·fs³/(8π²·fm³), then 10·log10.' : 'No overload when Δ·fs ≥ 2π·fm·Am.',
      working: kind === 'dmin' ? [out.lines[1]!, out.lines[3]!] : kind === 'amax' ? [out.lines[2]!, out.lines[3]!] : [out.lines[5]!],
    };
  },
  bilinear(r) {
    const p = pick(r, [1, 2, 4, 5, 10, 20] as const);
    const t = pick(r, [0.01, 0.02, 0.05, 0.1, 0.2] as const);
    const omega = pick(r, [1, 2, 5, 10, 20] as const);
    const out = solveBilinear({ num: [0, p], den: [1, p], t, omega });
    const kind = pick(r, ['pole', 'b0', 'warp'] as const);
    const value = Number((kind === 'pole' ? out.zPoles[0]!.re : kind === 'b0' ? out.b[0]! : out.w).toPrecision(4));
    return {
      prompt: [
        kind === 'warp' ? `An analog filter is turned into a digital one by the bilinear transform with T = ${t} s.` : `H(s) = ${p}/(s + ${p}) is turned into a digital filter by the bilinear transform with T = ${t} s.`,
        kind === 'pole' ? 'Where is the digital pole on the real axis?' : kind === 'b0' ? 'Writing H(z) = (b0 + b1·z⁻¹)/(1 + a1·z⁻¹), what is b0?' : `At what digital frequency ω (rad/sample) does the analog frequency Ω = ${omega} rad/s land?`,
      ],
      ask: kind === 'warp' ? 'ω in rad/sample' : kind === 'pole' ? 'Pole z' : 'b0',
      kind: 'number',
      value,
      tolerance: Math.max(0.0005, Math.abs(value) * 0.002),
      answer: String(value),
      hint: kind === 'warp' ? 'ω = 2·arctan(ΩT/2).' : kind === 'pole' ? 'z = (1 + sT/2)/(1 − sT/2) at the s-plane pole.' : 'Put s = (2/T)(1 − z⁻¹)/(1 + z⁻¹), multiply by (1 + z⁻¹) and divide by the constant term of the denominator.',
      working: kind === 'warp' ? [out.lines[6]!] : kind === 'pole' ? [out.lines[4]!] : out.lines.slice(0, 3),
    };
  },
  svm(r) {
    const pts = (lo: number, hi: number) => {
      const out: [number, number][] = [];
      while (out.length < 3) {
        const p: [number, number] = [int(r, lo, hi), int(r, lo, hi)];
        if (!out.some((q) => q[0] === p[0] && q[1] === p[1])) out.push(p);
      }
      return out;
    };
    const pos = pts(4, 7);
    const neg = pts(0, 3);
    const test: [number, number] = [int(r, 1, 6), int(r, 1, 6)];
    const out = solveSvm({ pos, neg, test });
    const kind = pick(r, ['width', 'width', 'class'] as const);
    const show = (p: [number, number][]) => p.map((q) => `(${q[0]}, ${q[1]})`).join(', ');
    if (kind === 'class' && out.testClass !== 0) {
      return {
        prompt: [`Class +1: ${show(pos)}. Class −1: ${show(neg)}.`, `A hard-margin linear SVM is trained on these points. Which class does it give the new point (${test[0]}, ${test[1]})? Answer 1 or −1.`],
        ask: 'Class, 1 or −1',
        kind: 'number',
        value: out.testClass!,
        tolerance: 0.01,
        answer: String(out.testClass),
        hint: 'Find the widest gap between the classes; the sign of w·x + b gives the class.',
        working: [out.lines[2]!, out.lines[6]!],
      };
    }
    const value = Number(out.width.toPrecision(4));
    return {
      prompt: [`Class +1: ${show(pos)}. Class −1: ${show(neg)}.`, 'What is the margin width 2/‖w‖ of the hard-margin linear SVM (the distance between the two gutters)?'],
      ask: 'Margin width',
      kind: 'number',
      value,
      tolerance: Math.max(0.005, value * 0.003),
      answer: String(value),
      hint: 'Try each +1 point minus each −1 point and the normal to each same-class pair; keep the direction with the widest gap.',
      working: out.lines.slice(1, 5),
    };
  },
  wilcoxon(r) {
    const n = int(r, 6, 8);
    // distinct nonzero differences, so there are no ties and no zeros
    const used = new Set<number>();
    const d = Array.from({ length: n }, () => {
      let m = int(r, 1, 15);
      while (used.has(m)) m = (m % 15) + 1;
      used.add(m);
      return pick(r, [1, 1, -1] as const) * m;
    });
    const before = d.map(() => int(r, 40, 70));
    const after = before.map((x, i) => x + d[i]!);
    const out = solveWilcoxon({ a: after, b: before, alpha: 0.05 });
    const kind = pick(r, ['t', 't', 'wplus', 'z'] as const);
    const value = kind === 't' ? out.t : kind === 'wplus' ? out.wPlus : out.z;
    return {
      prompt: [`Paired scores for ${n} students. After: ${after.join(', ')}. Before: ${before.join(', ')}.`, kind === 't' ? 'Take d = after − before, rank |d| from 1 (smallest). What is the Wilcoxon statistic T = min(W+, W−)?' : kind === 'wplus' ? 'Take d = after − before, rank |d| from 1 (smallest). What is W+, the sum of the ranks of the positive differences?' : 'Using the normal approximation with a continuity correction, z = (|W+ − n(n + 1)/4| − 0.5)/σ. What is z?'],
      ask: kind === 't' ? 'T' : kind === 'wplus' ? 'W+' : 'z',
      kind: 'number',
      value,
      tolerance: kind === 'z' ? 0.01 : 0,
      answer: fmtWilcoxon(value),
      hint: kind === 'z' ? 'With no ties σ = √(n(n + 1)(2n + 1)/24); the mean of W+ is n(n + 1)/4.' : 'W+ + W− = n(n + 1)/2, so once you have one sum the other follows; T is the smaller.',
      working: [`Differences by size: ${out.ranked.map((p) => `${fmtWilcoxon(p.d)}→${fmtWilcoxon(p.rank!)}`).join(', ')}. W+ = ${fmtWilcoxon(out.wPlus)}, W− = ${fmtWilcoxon(out.wMinus)}, σ = ${fmtWilcoxon(out.sd)}.`, out.answer],
    };
  },
  txline(r) {
    // realistic sizes for each voltage level, so the regulation stays in a textbook range
    const level = pick(r, [
      { kv: 11, mw: [1, 3], r: [1, 3], x: [3, 8] },
      { kv: 33, mw: [5, 15], r: [2, 6], x: [8, 20] },
      { kv: 66, mw: [10, 30], r: [4, 10], x: [15, 35] },
    ] as const);
    const kv = level.kv;
    const mw = int(r, level.mw[0], level.mw[1]);
    const pf = pick(r, [0.75, 0.8, 0.85, 0.9, 0.95] as const);
    const res = int(r, level.r[0], level.r[1]);
    const x = int(r, level.x[0], level.x[1]);
    const out = solveTxLine({ model: 'short', kv, mw, pf, lead: false, r: res, x, b: 0 });
    const kind = pick(r, ['vs', 'reg', 'eff'] as const);
    const value = kind === 'vs' ? out.vsLine : kind === 'reg' ? out.regulation : out.efficiency;
    return {
      prompt: [`A short three-phase line has R = ${res} Ω and X = ${x} Ω per phase. It delivers ${mw} MW at ${kv} kV (line) and power factor ${pf} lagging.`, kind === 'vs' ? 'What is the sending-end line voltage in kV?' : kind === 'reg' ? 'What is the voltage regulation in %?' : 'What is the transmission efficiency in %?'],
      ask: kind === 'vs' ? 'Vs (kV)' : kind === 'reg' ? 'regulation (%)' : 'efficiency (%)',
      kind: 'number',
      value,
      tolerance: kind === 'vs' ? 0.02 + 0.002 * value : 0.1,
      answer: fmtTxLine(value),
      hint: kind === 'eff' ? 'Ir = P/(√3·V·pf); the loss is 3·Ir²·R; efficiency = P/(P + loss).' : 'Work per phase: Vr = V/√3 at 0°, Ir = P/(√3·V·pf) at −arccos(pf). Vs = Vr + (R + jX)·Ir; the line voltage is √3·|Vs|. Regulation = (Vs − Vr)/Vr for a short line.',
      working: [`Ir = ${fmtTxLine(out.isMag)} A; Vs per phase = ${fmtTxLine(Math.hypot(out.vs[0], out.vs[1]))} kV, ${fmtTxLine(out.vsLine)} kV line; loss ${fmtTxLine(out.loss)} MW.`, out.answer],
    };
  },
  pcp(r) {
    const word = () => Array.from({ length: int(r, 1, 3) }, () => pick(r, ['a', 'b'] as const)).join('');
    // Random dominoes until one has a match of 2 to 6 dominoes; a fixed textbook set if none turns up.
    let tiles: PcpTile[] = [
      { top: 'b', bottom: 'ca' },
      { top: 'a', bottom: 'ab' },
      { top: 'ca', bottom: 'a' },
      { top: 'abc', bottom: 'c' },
    ];
    for (let tries = 0; tries < 300; tries++) {
      const t = Array.from({ length: 3 }, () => ({ top: word(), bottom: word() }));
      const m = solvePcp({ tiles: t, depth: 6 });
      if (m.status === 'match' && m.match.length >= 2) {
        tiles = t;
        break;
      }
    }
    const out = solvePcp({ tiles, depth: 6 });
    const list = tiles.map((t, i) => `${i + 1}: ${t.top}/${t.bottom}`).join(', ');
    const kind = out.starters.length === 1 ? pick(r, ['count', 'first'] as const) : 'count';
    const value = kind === 'count' ? out.match.length : out.starters[0]!;
    return {
      prompt: [`Dominoes (top/bottom): ${list}. Any domino may be used any number of times.`, kind === 'count' ? 'What is the smallest number of dominoes in a match (tops and bottoms spelling the same string)?' : 'Only one domino can start a match. Which one (its number)?'],
      ask: kind === 'count' ? 'Dominoes in the shortest match' : 'Domino number',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: kind === 'count' ? 'Start with a domino whose top and bottom agree as far as the shorter goes, then keep adding dominoes that extend the shorter row to agree with the overhang.' : 'A first domino needs one side to be the start of the other.',
      working: [`Dominoes that can start: ${out.starters.join(', ')}.`, out.answer],
    };
  },
  mvd(r) {
    const courses = pick(r, [['DB', 'OS'], ['CN', 'AI'], ['TOC', 'DSA']] as const);
    const teachers = ['Rao', 'Iyer', 'Shah', 'Das', 'Nair', 'Gill'];
    const books = ['B1', 'B2', 'B3', 'B4'];
    const rows: string[][] = [];
    for (const [ci, c] of courses.slice(0, int(r, 1, 2)).entries()) {
      const ts = teachers.splice(int(r, 0, teachers.length - 2), ci === 0 ? 2 : int(r, 1, 2));
      const b0 = int(r, 0, 1);
      const bs = books.slice(b0, b0 + int(r, 2, 3));
      for (const t of ts) for (const b of bs) rows.push([c, t, b]);
    }
    // drop up to two rows, keeping at least three
    for (let k = int(r, 0, 2); k > 0 && rows.length > 3; k--) rows.splice(int(r, 0, rows.length - 1), 1);
    const out = solveMvd({ attrs: ['Course', 'Teacher', 'Book'], rows, x: [0], y: [1] });
    const kind = pick(r, ['missing', 'join'] as const);
    const value = kind === 'missing' ? out.missing.length : out.joinRows;
    return {
      prompt: [`Table (Course, Teacher, Book): ${rows.map((x) => `(${x.join(', ')})`).join(' ')}.`, kind === 'missing' ? 'How many rows must be added for Course ↠ Teacher to hold?' : 'Project the table onto (Course, Teacher) and (Course, Book). How many rows does the natural join of the two projections have?'],
      ask: kind === 'missing' ? 'Rows to add' : 'Rows in the join',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Within each course every teacher must appear with every book: count teachers × books per course and compare with the rows present.',
      working: [out.groups.map((g) => `${g.key}: ${g.yValues.length} teacher${g.yValues.length === 1 ? '' : 's'} × ${g.zValues.length} book${g.zValues.length === 1 ? '' : 's'} = ${g.yValues.length * g.zValues.length}`).join('; ') + '.', out.answer],
    };
  },
  kanban(r) {
    const started = [int(r, 2, 5)];
    const finished = [0];
    for (let i = 1; i <= 5; i++) {
      started.push(started[i - 1]! + int(r, 1, 3));
      finished.push(Math.min(started[i - 1]!, finished[i - 1]! + int(r, 1, 3)));
    }
    const out = solveKanban({ started, finished });
    const kind = pick(r, ['wip', 'tp', 'lead'] as const);
    const value = Number((kind === 'wip' ? out.avgWip : kind === 'tp' ? out.throughput : out.littleLead).toPrecision(4));
    return {
      prompt: [`A Kanban board records running totals at the end of days 0 to 5. Started: ${started.join(', ')}. Finished: ${finished.join(', ')}.`, kind === 'wip' ? 'What is the average work in progress over the six days (items)?' : kind === 'tp' ? 'What is the throughput in items per day over days 0 to 5?' : "Using Little's law, what is the average lead time in days (average WIP ÷ throughput)?"],
      ask: kind === 'wip' ? 'Average WIP' : kind === 'tp' ? 'Items/day' : 'Lead time (days)',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.005),
      answer: fmtKanban(value),
      hint: 'WIP each day = started − finished; average it over all six days. Throughput = (finished on day 5 − finished on day 0) ÷ 5. Lead time = average WIP ÷ throughput.',
      working: out.lines.slice(0, 4),
    };
  },
  tcpwin(r) {
    const mbps = pick(r, [100, 155, 622, 1000, 2500, 10000] as const);
    const rttMs = pick(r, [20, 40, 50, 80, 100, 200, 300] as const);
    const out = solveTcpWin({ mbps, rttMs, mslS: 120 });
    const kind = pick(r, ['wrap', 'bdp', 'shift', 'plain'] as const);
    const value = kind === 'wrap' ? out.wrapS : kind === 'bdp' ? out.bdp / 1e6 : kind === 'shift' ? out.shift! : out.plainMbps;
    const shown = Number(value.toPrecision(4));
    return {
      prompt: [`A TCP connection runs over a ${mbps} Mbps link with a round-trip time of ${rttMs} ms (1 Mbps = 10⁶ bit/s).`, kind === 'wrap' ? 'Sending flat out, after how many seconds do the 32-bit byte sequence numbers wrap around?' : kind === 'bdp' ? 'What is the bandwidth-delay product in MB (10⁶ bytes)?' : kind === 'shift' ? 'What is the smallest window scale shift S so that 65,535 × 2^S bytes covers the bandwidth-delay product?' : 'With the plain 65,535-byte window and no scaling, what is the best throughput in Mbps?'],
      ask: kind === 'wrap' ? 'Seconds' : kind === 'bdp' ? 'MB' : kind === 'shift' ? 'Shift S' : 'Mbps',
      kind: 'number',
      value: shown,
      tolerance: kind === 'shift' ? 0 : Math.max(0.01, shown * 0.005),
      answer: fmtTcpWin(shown),
      hint: kind === 'wrap' ? 'Wrap time = 2³² bytes ÷ (rate in bytes per second).' : kind === 'bdp' ? 'BDP = rate in bytes per second × RTT in seconds.' : kind === 'shift' ? 'Divide the BDP by 65,535 and round up to the next power of two; S is that power.' : 'At most one window per round trip: 65,535 × 8 bits ÷ RTT, but never more than the link rate.',
      working: kind === 'wrap' ? [out.lines[3]!] : kind === 'bdp' ? [out.lines[0]!] : kind === 'shift' ? [out.lines[0]!, out.lines[2]!] : [out.lines[1]!],
    };
  },
  dram(r) {
    const rows = pick(r, [1024, 2048, 4096, 8192] as const);
    const periodMs = pick(r, [4, 8, 16, 32, 64] as const);
    const rowNs = pick(r, [50, 60, 80, 100, 120] as const);
    const out = solveDram({ rows, periodMs, rowNs, groups: 1 });
    const kind = pick(r, ['overhead', 'interval', 'burst'] as const);
    const value = Number((kind === 'overhead' ? out.overhead : kind === 'interval' ? out.intervalNs / 1000 : out.burstNs / 1000).toPrecision(4));
    return {
      prompt: [`A DRAM has ${rows} rows. Every row must be refreshed once every ${periodMs} ms, and refreshing one row takes ${rowNs} ns.`, kind === 'overhead' ? 'What percentage of time is spent refreshing?' : kind === 'interval' ? 'With distributed refresh, how many µs apart are the row refreshes?' : 'With burst refresh, for how many µs at a stretch is the memory unavailable?'],
      ask: kind === 'overhead' ? 'Overhead (%)' : 'µs',
      kind: 'number',
      value,
      tolerance: Math.max(0.001, value * 0.005),
      answer: fmtDram(value),
      hint: kind === 'overhead' ? 'Overhead = rows × row time ÷ refresh period.' : kind === 'interval' ? 'Spread the rows evenly: interval = period ÷ rows.' : 'All rows back to back: rows × row time.',
      working: kind === 'overhead' ? out.lines.slice(1, 3) : kind === 'interval' ? [out.lines[3]!] : [out.lines[4]!],
    };
  },
  nandnor(r) {
    const mode = pick(r, ['nand', 'nor'] as const);
    const V = ['A', 'B', 'C', 'D'];
    const terms: string[][] = [];
    for (let k = int(r, 2, 3); k > 0; k--) {
      const vs = V.filter(() => r() < 0.5);
      if (!vs.length) vs.push(pick(r, V));
      terms.push(vs.map((v) => `${v}${r() < 0.35 ? "'" : ''}`));
    }
    const text = mode === 'nand' ? terms.map((t) => t.join('')).join(' + ') : terms.map((t) => (t.length > 1 ? `(${t.join(' + ')})` : t[0])).join('');
    const comp = pick(r, [true, false] as const);
    const out = solveNandNor(parseNandNor(mode, text, comp).values!);
    const G = mode === 'nand' ? 'NAND' : 'NOR';
    return {
      prompt: [`F = ${text}`, `Built as a two-level ${G}–${G} circuit${comp ? ' with complemented inputs available' : ' with only uncomplemented inputs (each needed complement uses a ' + G + ' gate as an inverter)'}, how many ${G} gates are needed?`],
      ask: `${G} gates`,
      kind: 'number',
      value: out.total,
      tolerance: 0,
      answer: String(out.total),
      hint: `One ${G} for each term with two or more literals, one output ${G}; a one-literal term goes straight into the output gate complemented.`,
      working: [out.demorgan, out.answer],
    };
  },
  impactload(r) {
    // Only bars that stay elastic, so the formulas hold.
    let W = 100;
    let h = 0;
    let A = 100;
    let L = 1000;
    let out = solveImpactLoad({ W, h, A, L, E: 200, sy: 250 });
    for (let tries = 0; tries < 40; tries++) {
      W = pick(r, [100, 200, 500, 1000, 2000, 5000] as const);
      h = pick(r, [0, 5, 10, 20, 50, 100] as const);
      A = pick(r, [100, 150, 200, 300, 500, 1000] as const);
      L = pick(r, [1000, 1500, 2000, 3000] as const);
      out = solveImpactLoad({ W, h, A, L, E: 200, sy: 250 });
      if (out.safe) break;
    }
    const kind = pick(r, ['stress', 'delta', 'energy', 'hmax'] as const);
    const value = kind === 'stress' ? out.sImpact : kind === 'delta' ? out.dImpact : kind === 'energy' ? out.energy : out.hMax;
    const how = h === 0 ? `is suddenly applied (h = 0)` : `falls through ${h} mm onto a collar`;
    return {
      prompt: [
        `A load of ${W} N ${how} at the lower end of a vertical steel bar ${L} mm long with a cross-section of ${A} mm² (E = 200 GPa, yield stress 250 MPa).`,
        kind === 'stress' ? 'What is the largest stress in the bar, in MPa?' : kind === 'delta' ? 'What is the largest extension of the bar, in mm?' : kind === 'energy' ? 'What is the strain energy stored at the largest extension, in J?' : 'From what height (in mm) could the same load fall before the bar reaches its yield stress?',
      ],
      ask: kind === 'stress' ? 'σ (MPa)' : kind === 'delta' ? 'δ (mm)' : kind === 'energy' ? 'U (J)' : 'h (mm)',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.005),
      answer: fmtImpactLoad(value).replace('−', '-'),
      hint:
        kind === 'stress'
          ? 'σ = (W/A)(1 + √(1 + 2AEh/(WL))), with E = 200 000 N/mm²; for h = 0 this is 2W/A.'
          : kind === 'delta'
            ? 'Find the peak stress σ = (W/A)(1 + √(1 + 2AEh/(WL))), then δ = σL/E.'
            : kind === 'energy'
              ? 'U = σ²AL/(2E) in N·mm, which equals W(h + δ); divide by 1000 for joules.'
              : 'Set the work W(h + δ) equal to σy²AL/(2E) with δ = σyL/E: h = σy²AL/(2EW) − σyL/E.',
      working: [`W/A = ${fmtImpactLoad(out.sGradual)} MPa, peak σ = ${fmtImpactLoad(out.sImpact)} MPa.`, out.answer],
    };
  },
  predcorr(r) {
    const eq = pick(r, [
      { text: 'x + y', F: (x: number, y: number) => x + y },
      { text: 'x − y', F: (x: number, y: number) => x - y },
      { text: '2x + y', F: (x: number, y: number) => 2 * x + y },
      { text: 'x + 2y', F: (x: number, y: number) => x + 2 * y },
      { text: 'y − x²', F: (x: number, y: number) => y - x * x },
    ] as const);
    const h = pick(r, [0.1, 0.2] as const);
    const y0 = pick(r, [1, 2] as const);
    const method = pick(r, ['adams', 'milne'] as const);
    const want = pick(r, ['predicted', 'corrected'] as const);
    const start = solvePredCorr(parsePredCorr(eq.text.replace('²', '^2'), '', method, '0', String(y0), String(h), '4', '1').values!) as PredCorrResult;
    // The starting values as they would be given: rounded to 4 decimal places, slopes worked out from those.
    const ys = start.rows.slice(0, 4).map((row) => Math.round(row.y * 1e4) / 1e4);
    const xs = [0, h, 2 * h, 3 * h];
    const fs = ys.map((y, i) => eq.F(xs[i]!, y));
    const p = predictNext(method, h, ys, fs);
    const c = correctNext(method, h, ys, fs, eq.F(4 * h, p));
    const value = want === 'predicted' ? p : c;
    const info = PREDCORR_INFO[method];
    const show = (v: number) => (Math.round(v * 1e4) / 1e4).toFixed(4);
    const minus = (v: number) => show(v).replace('-', '−');
    return {
      prompt: [
        `y′ = ${eq.text} with h = ${h}. The starting values are y(0) = ${minus(ys[0]!)}, y(${h}) = ${minus(ys[1]!)}, y(${show(2 * h).replace(/0+$/, '')}) = ${minus(ys[2]!)} and y(${show(3 * h).replace(/0+$/, '')}) = ${minus(ys[3]!)}.`,
        want === 'predicted' ? `Using the ${info.name} predictor, what is the predicted y(${show(4 * h).replace(/0+$/, '')})? (4 decimal places)` : `Predict y(${show(4 * h).replace(/0+$/, '')}) with the ${info.name} predictor, then apply the corrector once. What is the corrected value? (4 decimal places)`,
      ],
      ask: want === 'predicted' ? 'predicted y₄' : 'corrected y₄',
      kind: 'number',
      value,
      tolerance: 0.0005,
      answer: show(value),
      hint: want === 'predicted' ? `Work out each slope fᵢ = f(xᵢ, yᵢ), then ${info.predictor}.` : `Predict with ${info.predictor}, find f₄ = f(x₄, predicted y₄), then correct with ${info.corrector}.`,
      working: [`Slopes f₀…f₃ = ${fs.map(minus).join(', ')}.`, `Predicted y₄ = ${minus(p)}; f(x₄, predicted) = ${minus(eq.F(4 * h, p))}; corrected y₄ = ${minus(c)}.`],
    };
  },
  burstpred(r) {
    const alpha = pick(r, [0.25, 0.5, 0.75] as const);
    const tau0 = pick(r, [6, 8, 10, 12] as const);
    const n = int(r, 3, 4);
    const bursts = Array.from({ length: n }, () => int(r, 2, 16));
    const out = solveBurstPred({ alpha, tau0, bursts });
    const value = out.nextPrediction;
    return {
      prompt: [`Shortest-job-first predicts each CPU burst by exponential averaging with α = ${alpha} and a first guess τ(1) = ${tau0} ms.`, `The measured bursts are ${bursts.join(', ')} ms. What is the predicted length of the next burst, τ(${n + 1}), in ms?`],
      ask: `τ(${n + 1}) (ms)`,
      kind: 'number',
      value,
      tolerance: 0.01,
      answer: fmtBurstPred(value).replace('−', '-'),
      hint: 'Apply τ(n+1) = α·t(n) + (1 − α)·τ(n) once per burst, starting from τ(1).',
      working: [`Predictions: ${out.rows.map((x) => fmtBurstPred(x.tau)).join(', ')}, then ${fmtBurstPred(value)}.`, out.answer],
    };
  },
  hopfield(r) {
    const n = 5;
    const rb = () => Array.from({ length: n }, () => (r() < 0.5 ? '1' : '0')).join('');
    const pats: string[] = [];
    while (pats.length < 3) {
      const p = rb();
      if (!pats.includes(p)) pats.push(p);
    }
    const W = hopfieldWeights(pats);
    const kind = pick(r, ['weight', 'energy'] as const);
    let i = int(r, 1, n);
    let j = int(r, 1, n - 1);
    if (j >= i) j++;
    if (j < i) [i, j] = [j, i];
    const state = rb();
    const value = kind === 'weight' ? W[i - 1]![j - 1]! : hopfieldEnergy(W, state);
    return {
      prompt: [
        `A Hopfield network of ${n} neurons stores ${pats.slice(0, -1).join(', ')} and ${pats[pats.length - 1]} with the Hebb rule (bit 1 → +1, bit 0 → −1; w(i,j) = Σ x(i)·x(j), w(i,i) = 0).`,
        kind === 'weight' ? `What is the weight w(${i},${j})?` : `What is the energy E = −½ Σ Σ w(i,j)·s(i)·s(j) of the state ${state}?`,
      ],
      ask: kind === 'weight' ? `w(${i},${j})` : 'E',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: kind === 'weight' ? 'Multiply bit i by bit j (as ±1) in each pattern and add the products.' : 'Build the weight matrix, then add w(i,j)·s(i)·s(j) over every pair i ≠ j and take minus a half of the total.',
      working: [`Weights row by row: ${W.map((row) => row.join(' ')).join(' | ')}.`, kind === 'weight' ? `w(${i},${j}) = ${value}.` : `E(${state}) = ${value}.`],
    };
  },
  histsel(r) {
    const n = int(r, 12, 20);
    let values = Array.from({ length: n }, () => int(r, 1, 10) * int(r, 1, 10));
    // Four equi-width buckets need at least four whole numbers between min and max.
    while (Math.max(...values) - Math.min(...values) < 4) values = Array.from({ length: n }, () => int(r, 1, 10) * int(r, 1, 10));
    const kind = pick(r, ['equi-width', 'equi-depth'] as const);
    const op = pick(r, ['<=', '>', '='] as const);
    const sorted = [...values].sort((a, b) => a - b);
    const c = op === '=' ? pick(r, sorted) : sorted[int(r, 2, n - 3)]!;
    const out = solveHistSel({ values, buckets: 4, op, c, d: c });
    const hist = kind === 'equi-width' ? out.equiWidth : out.equiDepth;
    const value = kind === 'equi-width' ? out.widthEstimate : out.depthEstimate;
    const pred = op === '<=' ? `A ≤ ${c}` : op === '>' ? `A > ${c}` : `A = ${c}`;
    return {
      prompt: [
        `An optimiser keeps a 4-bucket ${kind} histogram on the whole-number column A of ${n} rows: ${hist.map((b) => `${b.lo}–${b.hi}: ${b.count} rows`).join('; ')}.`,
        `Assuming the rows of each bucket are spread evenly over its whole numbers, how many rows does it estimate for ${pred}?`,
      ],
      ask: 'estimated rows',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, value * 0.005),
      answer: fmtHistSel(value).replace('−', '-'),
      hint: 'For each bucket lo–hi with count c, add c × (whole numbers of lo–hi that satisfy the condition) ÷ (hi − lo + 1).',
      working: [hist.map((b) => `${b.lo}–${b.hi}: ${b.count} × ${b.match}/${b.hi - b.lo + 1} = ${fmtHistSel(b.estimate)}`).join('; '), `Total ${fmtHistSel(value)} rows; the true count is ${out.trueCount}.`],
    };
  },
  linkbudget(r) {
    const f = pick(r, [900, 2400, 5800] as const);
    const d = pick(r, [0.2, 0.5, 1, 2, 5, 10] as const);
    const pt = pick(r, [10, 15, 20, 27, 30] as const);
    const gt = pick(r, [0, 2, 6, 10, 15] as const);
    const gr = pick(r, [0, 2, 6, 10] as const);
    const loss = pick(r, [0, 1, 2, 3] as const);
    const sens = pick(r, [-75, -80, -85, -90, -95] as const);
    const out = solveLinkBudget({ pt, gt, gr, f, d, loss, sens });
    const kind = pick(r, ['fspl', 'pr', 'margin'] as const);
    const value = kind === 'fspl' ? out.fspl : kind === 'pr' ? out.pr : out.margin;
    return {
      prompt: [
        `A ${f} MHz radio link is ${d} km long. The transmitter puts out ${pt} dBm into an antenna of ${gt} dBi; the receiving antenna has ${gr} dBi, cables and connectors lose ${loss} dB in all, and the receiver sensitivity is ${sens} dBm.`.replace(/-/g, '−'),
        kind === 'fspl' ? 'What is the free-space path loss, in dB?' : kind === 'pr' ? 'What is the received power, in dBm?' : 'What is the fade margin (received power minus sensitivity), in dB? Negative if the link fails.',
      ],
      ask: kind === 'fspl' ? 'FSPL (dB)' : kind === 'pr' ? 'Pr (dBm)' : 'margin (dB)',
      kind: 'number',
      value,
      tolerance: 0.05,
      answer: fmtDb(value).replace('−', '-'),
      hint: 'FSPL = 20·log10(d in km) + 20·log10(f in MHz) + 32.45; Pr = Pt + Gt + Gr − FSPL − losses; margin = Pr − sensitivity.',
      working: [`FSPL = ${fmtDb(out.fspl)} dB, Pr = ${fmtDb(out.pr)} dBm, margin = ${fmtDb(out.margin)} dB.`, out.answer],
    };
  },
  burnside(r) {
    const n = int(r, 3, 8);
    const k = int(r, 2, 4);
    const group = pick(r, ['rotations', 'dihedral'] as const);
    const out = solveBurnside({ n, k, group });
    const value = Number(out.answer);
    return {
      prompt: [
        `Beads on a circular string are each coloured with one of ${k} colours (not every colour has to be used).`,
        group === 'rotations' ? `How many different necklaces of ${n} beads are there, if two are the same when one can be turned into the other?` : `How many different bracelets of ${n} beads are there, if two are the same when one can be turned or flipped over into the other?`,
      ],
      ask: group === 'rotations' ? 'necklaces' : 'bracelets',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Burnside: average k^(cycles) over the symmetries. Turning by r places has gcd(n, r) cycles; a flip has (n + 1)/2 cycles for odd n, and n/2 + 1 or n/2 for even n.',
      working: [out.working, out.sentence],
    };
  },
  ruin(r) {
    const target = int(r, 4, 20);
    const start = int(r, 1, target - 1);
    const p = pick(r, [0.3, 0.4, 0.45, 0.5, 0.55, 0.6] as const);
    const out = solveRuin({ start, target, p });
    const kind = pick(r, ['win', 'ruin', 'rounds'] as const);
    const value = kind === 'win' ? out.win : kind === 'ruin' ? out.ruin : out.rounds;
    return {
      prompt: [
        `A player starts with ${start} coins and bets 1 coin a round, winning it with probability ${p} and losing it otherwise, until they have 0 coins or ${target} coins.`,
        kind === 'win' ? `What is the probability that they reach ${target} coins?` : kind === 'ruin' ? 'What is the probability that they are ruined (reach 0)?' : 'How many rounds does the game last on average?',
      ],
      ask: kind === 'rounds' ? 'expected rounds' : 'probability',
      kind: 'number',
      value,
      tolerance: kind === 'rounds' ? Math.max(0.05, value * 0.002) : 0.0015,
      answer: fmtRuin(value),
      hint: 'With r = q/p, P(win) = (1 − r^i)/(1 − r^N), or i/N when p = 0.5. Expected rounds: i/(q − p) − (N/(q − p))·P(win), or i·(N − i) when p = 0.5.',
      working: [out.working, out.answer],
    };
  },
  exergy(r) {
    const t0 = pick(r, [20, 25, 27, 30, 35] as const);
    const body = r() < 0.3;
    if (body) {
      const t1 = pick(r, [80, 90, 100, 150, 200] as const);
      const m = int(r, 1, 10);
      const c = pick(r, [4.187, 0.9, 0.5, 1.005] as const);
      const out = solveExergy({ mode: 'body', q: 0, t1, t2: t0, t0, m, c });
      return {
        prompt: [`A ${m} kg body with specific heat ${c} kJ/kg·K at ${t1} °C cools to the surroundings at ${t0} °C. Take T(K) = t + 273.15.`, 'How much of the heat it gives out is available energy, in kJ?'],
        ask: 'available energy (kJ)',
        kind: 'number',
        value: out.ae1,
        tolerance: Math.max(0.05, out.ae1 * 0.003),
        answer: fmtExergy(out.ae1),
        hint: 'Q = m·c·(T − T0); unavailable = T0·m·c·ln(T/T0); available = Q − unavailable.',
        working: [...out.working, out.answer],
      };
    }
    const t1 = pick(r, [300, 400, 500, 600, 800, 1000] as const);
    const t2 = pick(r, [t0 + 50, 100, 150, 200, 250].filter((t) => t < t1 && t >= t0));
    const q = pick(r, [100, 500, 1000, 2000, 5000] as const);
    const out = solveExergy({ mode: 'transfer', q, t1, t2, t0, m: 0, c: 0 });
    const kind = pick(r, ['ae', 'loss', 'sgen'] as const);
    const value = kind === 'ae' ? out.ae1 : kind === 'loss' ? out.loss : out.sgen;
    return {
      prompt: [
        `${q} kJ of heat leaves a reservoir at ${t1} °C and flows into a body at ${t2} °C; the surroundings are at ${t0} °C. Take T(K) = t + 273.15.`,
        kind === 'ae' ? `How much of the heat is available energy at ${t1} °C, in kJ?` : kind === 'loss' ? 'How much available energy is lost in the transfer, in kJ?' : 'How much entropy is generated, in kJ/K?',
      ],
      ask: kind === 'sgen' ? 'S_gen (kJ/K)' : kind === 'ae' ? 'available energy (kJ)' : 'loss (kJ)',
      kind: 'number',
      value,
      tolerance: kind === 'sgen' ? Math.max(0.0005, value * 0.003) : Math.max(0.05, value * 0.003),
      answer: fmtExergy(value),
      hint: 'Available = Q·(1 − T0/T). Entropy generated = Q/T2 − Q/T1; the loss of available energy is T0 times that.',
      working: [...out.working, out.answer],
    };
  },
  hull(r) {
    const n = int(r, 6, 8);
    const seen = new Set<string>();
    const pts: { id: number; x: number; y: number }[] = [];
    while (pts.length < n) {
      const x = int(r, 0, 8);
      const y = int(r, 0, 8);
      if (seen.has(`${x},${y}`)) continue;
      seen.add(`${x},${y}`);
      pts.push({ id: pts.length + 1, x, y });
    }
    const out = solveHull(pts);
    const kind = out.collinear ? 'count' : pick(r, ['count', 'area'] as const);
    const value = kind === 'count' ? out.hull.length : out.area;
    return {
      prompt: [`Points: ${pts.map((p) => `P${p.id}(${p.x}, ${p.y})`).join(', ')}.`, kind === 'count' ? 'How many points are vertices of the convex hull (points in the middle of an edge do not count)?' : 'What is the area of the convex hull?'],
      ask: kind === 'count' ? 'hull vertices' : 'area',
      kind: 'number',
      value,
      tolerance: kind === 'count' ? 0 : 0.01,
      answer: kind === 'count' ? String(value) : fmtHull(value),
      hint: 'Start from the lowest point, sort the rest by angle, and keep only left turns. The area of the hull polygon is half |Σ (x_i·y_(i+1) − x_(i+1)·y_i)|.',
      working: [out.steps[0]!.note, `Hull: ${out.hull.map((id) => `P${id}`).join(' → ')}.`, out.answer],
    };
  },
  netgraph(r) {
    const nodes = int(r, 3, 5);
    const branches: { id: number; from: number; to: number }[] = [];
    for (let k = 2; k <= nodes; k++) {
      const j = int(r, 1, k - 1);
      branches.push(r() < 0.5 ? { id: 0, from: j, to: k } : { id: 0, from: k, to: j });
    }
    const extra = int(r, 1, 3);
    for (let e = 0; e < extra; e++) {
      const a = int(r, 1, nodes);
      let b = int(r, 1, nodes);
      if (b === a) b = (a % nodes) + 1;
      branches.push({ id: 0, from: a, to: b });
    }
    branches.forEach((x, i) => (x.id = i + 1));
    const out = solveNetGraph({ nodes, branches, tree: [] });
    const kind = pick(r, ['loops', 'trees', 'entry'] as const);
    const li = int(r, 0, out.links.length - 1);
    const link = out.links[li]!;
    const col = int(r, 1, branches.length);
    const value = kind === 'loops' ? out.links.length : kind === 'trees' ? out.trees : out.tieSet[li]![col - 1]!;
    return {
      prompt: [
        `A network graph has ${nodes} nodes and ${branches.length} oriented branches: ${branches.map((x) => `b${x.id}: ${x.from}→${x.to}`).join(', ')}. Take the tree ${out.twigs.map((t) => `b${t}`).join(', ')}.`,
        kind === 'loops' ? 'How many fundamental loops (tie-sets) are there?' : kind === 'trees' ? 'How many different trees does the graph have? (Hint: det(A·Aᵀ) for the reduced incidence matrix A.)' : `In the fundamental tie-set matrix, what is the entry for the loop of link b${link} and branch b${col}? (+1 along the loop, which follows b${link}; −1 against it; 0 if not in the loop.)`,
      ],
      ask: kind === 'loops' ? 'fundamental loops' : kind === 'trees' ? 'trees' : 'entry (1, -1 or 0)',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Links = b − n + 1. Each link closes one loop with the tree path between its ends. The number of trees is det(A·Aᵀ).',
      working: [`Twigs ${out.twigs.map((t) => `b${t}`).join(', ')}; links ${out.links.map((l) => `b${l}`).join(', ')}.`, `Loop of b${link}: ${out.tieSet[li]!.map((v, i) => (v ? `${v > 0 ? '+' : '−'}b${i + 1}` : '')).filter(Boolean).join(' ')}.`, out.answer],
    };
  },
  peephole(r) {
    const v = () => pick(r, ['a', 'b', 'R0', 'R1'] as const);
    const code: PeepLine[] = [];
    const reg = pick(r, ['R0', 'R1'] as const);
    const x = pick(r, ['a', 'b', 'c'] as const);
    code.push({ op: 'MOV', args: [x, reg] });
    if (r() < 0.6) code.push({ op: 'MOV', args: [reg, x] });
    code.push(pick(r, [{ op: 'ADD', args: ['#0', reg] }, { op: 'MUL', args: ['#1', reg] }, { op: 'ADD', args: [v(), reg] }] as PeepLine[]));
    code.push({ op: 'MUL', args: [pick(r, ['#2', '#3', '#4', '#8'] as const), reg] });
    if (r() < 0.6) {
      code.push({ op: 'JMP', args: ['L1'] });
      if (r() < 0.5) code.push({ op: 'MOV', args: [v(), reg] });
      code.push({ op: 'LABEL', args: ['L1'] });
    }
    if (r() < 0.5) code.push({ op: 'MOV', args: [reg, reg] });
    code.push({ op: 'MOV', args: [reg, 'y'] });
    code.push({ op: 'HALT', args: [] });
    const out = solvePeephole(code);
    return {
      prompt: [`Apply peephole optimisation (redundant load/store, self copy, algebraic identities, strength reduction of MUL by a power of 2 to SHL, jump chaining, jumps to the next line, unreachable code, unused labels) until nothing changes:`, code.map(peepText).join('; '), 'How many instructions are left (labels do not count)?'],
      ask: 'instructions left',
      kind: 'number',
      value: out.after,
      tolerance: 0,
      answer: String(out.after),
      hint: 'Work down the code: delete lines that change nothing or can never run, then look again, since one change can expose another.',
      working: [...out.changes.map((c) => `Pass ${c.pass}, ${c.ruleName}: ${c.before}${c.after ? ` → ${c.after}` : ' deleted'}.`), `Left: ${out.output.map(peepText).join('; ')}.`, out.answer],
    };
  },
  dataflow(r) {
    const p = pick(r, DATAFLOW_PROGRAMS);
    const walk = () => {
      const path = [p.nodes[0]!.id];
      for (;;) {
        const n = p.nodes.find((x) => x.id === path[path.length - 1])!;
        if (n.next !== undefined) path.push(n.next);
        else if (n.t !== undefined) path.push(path.length > 9 || r() < 0.4 ? n.f! : n.t);
        else return path;
      }
    };
    const paths = Array.from({ length: int(r, 1, 2) }, walk);
    const out = solveDataflow({ program: p.id, paths });
    const lines = [`Program "${p.name}", one node per line (defs, c-uses, p-uses in brackets):`, ...p.nodes.map((n) => `${n.id}: ${n.code}  [def ${n.defs.join(', ') || '—'}; c-use ${n.cuses.join(', ') || '—'}; p-use ${n.puses.join(', ') || '—'}]${n.next !== undefined ? `  → ${n.next}` : n.t !== undefined ? `  → true ${n.t}, false ${n.f}` : ''}`)];
    if (r() < 0.4) {
      const v = pick(r, out.variables);
      const mine = out.pairs.filter((x) => x.variable === v);
      return {
        prompt: [...lines, `How many du-pairs does the variable ${v} have? (A p-use counts once for each outgoing edge of its decision.)`],
        ask: `du-pairs of ${v}`,
        kind: 'number',
        value: mine.length,
        tolerance: 0,
        answer: String(mine.length),
        hint: `For each definition of ${v}, follow the graph until ${v} is defined again and list every node that uses it on the way.`,
        working: [`${mine.map((x) => x.label).join('; ')}`, `${mine.length} du-pairs`],
      };
    }
    return {
      prompt: [...lines, `Test paths: ${paths.map((x) => x.join(' ')).join('; ')}.`, 'What all-uses coverage do these paths reach, in per cent?'],
      ask: 'All-uses coverage (%)',
      kind: 'number',
      value: out.allUses.pct,
      tolerance: 0.5,
      answer: String(out.allUses.pct),
      hint: 'List every du-pair, then tick those where a path runs from the definition to the use with no redefinition in between.',
      working: [...out.runs.map((x) => x.note), `${out.allUses.covered} of ${out.allUses.total} du-pairs = ${out.allUses.pct}%`],
    };
  },
  omega(r) {
    const shuffle = (xs: number[]) => {
      const p = xs.slice();
      for (let i = p.length - 1; i > 0; i--) {
        const j = int(r, 0, i);
        [p[i], p[j]] = [p[j]!, p[i]!];
      }
      return p;
    };
    const full = r() < 0.4;
    const dst = shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
    const src = full ? [0, 1, 2, 3, 4, 5, 6, 7] : shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, int(r, 3, 4));
    const requests = src.map((s, i) => [s, dst[i]!] as [number, number]);
    const out = solveOmega({ n: 8, requests });
    const list = requests.map(([s, d]) => `${s}→${d}`).join(', ');
    const rule = 'An 8×8 omega network: 3 stages of four 2×2 switches, each stage after a perfect shuffle (rotate the 3-bit line number left). Destination-tag routing: at stage i take the upper output if bit i of the destination (most significant first) is 0, else the lower. When two messages want the same output, the one listed first wins and the other waits for the next pass.';
    return full
      ? {
          prompt: [rule, `Every input sends a message: ${list}.`, 'How many passes does this permutation need?'],
          ask: 'passes',
          kind: 'number',
          value: out.passes.length,
          tolerance: 0,
          answer: String(out.passes.length),
          hint: 'Route the messages in order, marking each switch output as it is taken; any message that finds its output taken waits for the next pass.',
          working: [...out.passes.map((x) => x.note), out.answer],
        }
      : {
          prompt: [rule, `Requests, in priority order: ${list}.`, 'How many messages get through in the first pass?'],
          ask: 'messages in pass 1',
          kind: 'number',
          value: out.firstPass,
          tolerance: 0,
          answer: String(out.firstPass),
          hint: 'Follow each message stage by stage: shuffle the line number, then set the last bit to the next destination bit. Two messages clash if they reach the same line at the same stage.',
          working: [...out.passes.map((x) => x.note), out.answer],
        };
  },
  fastadd(r) {
    const n = pick(r, [8, 12, 16, 24, 32]);
    const ks = Array.from({ length: n - 1 }, (_, i) => i + 2).filter((k) => n % k === 0 && k < n);
    const k = pick(r, ks);
    const scheme = pick(r, ['skip', 'select'] as const);
    const t = scheme === 'skip' ? skipTimes(n, k) : selectTimes(n, k);
    const model = 'Unit gate delays Δ: p and g ready at 1Δ, each ripple stage 2Δ, each sum 1Δ after its carry, block propagate P at 2Δ, a skip (AND-OR) or select multiplexer 2Δ. In carry-skip, an incoming carry only ripples inside a block to reach its sum bits (the full ripple through a block with P = 1 is a false path).';
    return {
      prompt: [model, `${n === 8 ? 'An' : 'A'} ${n}-bit carry-${scheme} adder uses ${n / k} blocks of ${k} bits. What is its worst-case addition time, in gate delays?`],
      ask: 'worst case (Δ)',
      kind: 'number',
      value: t.total,
      tolerance: 0,
      answer: String(t.total),
      hint: scheme === 'skip' ? 'Ripple out of the first block, skip each middle block (2Δ each), then ripple inside the last block up to its top sum bit: 4k + 2·(n/k) − 4.' : 'Ripple out of the first block, then one 2Δ multiplexer per later block: 2k + 2·(n/k) − 1.',
      working: [scheme === 'skip' ? `4·${k} + 2·${n / k} − 4 = ${t.total}Δ` : `2·${k} + 2·${n / k} − 1 = ${t.total}Δ`, `The last output ready is ${t.last}; ripple carry would take ${2 * n + 1}Δ.`],
    };
  },
  optbst(r) {
    const n = int(r, 3, 4);
    const keys = pick(r, [['a', 'b', 'c', 'd'], ['do', 'if', 'int', 'while'], ['10', '20', '30', '40'], ['cat', 'dog', 'emu', 'fox']] as const).slice(0, n);
    const p = Array.from({ length: n }, () => int(r, 1, 6));
    const q = Array.from({ length: n + 1 }, () => int(r, 0, 3));
    const out = solveOptBst({ keys: [...keys], p, q });
    const askRoot = r() < 0.4;
    return {
      prompt: [`Keys ${keys.join(' < ')} with success weights p = (${p.join(', ')}) and failure weights q0…q${n} = (${q.join(', ')}).`, 'Using w(i, j) = w(i, j − 1) + p_j + q_j and c(i, j) = min over i < k ≤ j of c(i, k − 1) + c(k, j), plus w(i, j), with c(i, i) = 0:', askRoot ? 'Which key is the root of the optimal tree? Give its position (1 for the smallest key; the smallest position on a tie).' : `What is c(0, ${n}), the cost of the optimal tree?`],
      ask: askRoot ? 'root position' : `c(0, ${n})`,
      kind: 'number',
      value: askRoot ? out.tree.key : out.cost,
      tolerance: 0,
      answer: String(askRoot ? out.tree.key : out.cost),
      hint: 'Fill the table diagonal by diagonal: first every (i, i + 1), then (i, i + 2), and so on, keeping the best root of each cell.',
      working: [...out.diagonals.slice(1).flat().map((c) => optBstCellText(c, [...keys])), out.answer],
    };
  },
  ac3(r) {
    const vars = ['A', 'B', 'C', 'D'].slice(0, int(r, 3, 4));
    for (;;) {
      const domains = vars.map(() => [1, 2, 3, 4].filter(() => r() < 0.8).map(String));
      if (domains.some((d) => !d.length)) continue;
      const constraints = Array.from({ length: int(r, 2, 4) }, () => {
        const i = int(r, 0, vars.length - 2);
        const j = int(r, i + 1, vars.length - 1);
        return { a: vars[i]!, op: pick(r, ['<', '≠', '<', '≤', '>'] as Ac3Op[]), b: vars[j]! };
      }).filter((c, k, all) => all.findIndex((d) => d.a === c.a && d.b === c.b && d.op === c.op) === k);
      const out = solveAc3({ vars, domains, constraints });
      if (out.wiped) continue;
      const v = pick(r, vars);
      const left = out.domains[vars.indexOf(v)]!.length;
      return {
        prompt: [`Domains: ${vars.map((x, i) => `${x} = {${domains[i]!.join(', ')}}`).join('; ')}.`, `Constraints: ${constraints.map((c) => `${c.a} ${c.op} ${c.b}`).join(', ')}.`, `After AC-3 has made every arc consistent, how many values are left in the domain of ${v}?`],
        ask: `values left in ${v}`,
        kind: 'number',
        value: left,
        tolerance: 0,
        answer: String(left),
        hint: 'Revise each arc X → Y: drop every value of X that no value of Y satisfies; when X shrinks, revise the arcs that point into X again.',
        working: [...out.steps.filter((x) => x.removed.length).map((x) => x.note), `Final: ${vars.map((x, i) => `${x} = {${out.domains[i]!.join(', ')}}`).join('; ')}.`],
      };
    }
  },
  hungarian(r) {
    const n = int(r, 3, 4);
    const costs = Array.from({ length: n }, () => Array.from({ length: n }, () => int(r, 1, 15)));
    const maximise = r() < 0.25;
    const out = solveHungarian({ costs, maximise });
    const askLines = !maximise && r() < 0.3;
    const table = costs.map((row, i) => `W${i + 1}: ${row.join(' ')}`).join('; ');
    return {
      prompt: [`${n} workers W1…W${n} and ${n} jobs J1…J${n}, one job each. The ${maximise ? 'profit' : 'cost'} of each worker on jobs J1…J${n}: ${table}.`, askLines ? 'After subtracting each row minimum and then each column minimum, what is the fewest number of lines that cover every zero?' : `What is the ${maximise ? 'largest total profit' : 'least total cost'} of an assignment?`],
      ask: askLines ? 'lines' : maximise ? 'largest total profit' : 'least total cost',
      kind: 'number',
      value: askLines ? out.firstLines : out.total,
      tolerance: 0,
      answer: String(askLines ? out.firstLines : out.total),
      hint: maximise ? 'Turn profit into loss: subtract every entry from the largest, then reduce rows and columns, cover the zeros and adjust until n lines are needed.' : 'Reduce rows, then columns, then cover the zeros with the fewest lines; while there are fewer than n lines, adjust by the smallest uncovered entry.',
      working: [...out.steps.map((s) => s.note), out.answer],
    };
  },
  openchannel(r) {
    const rect = r() < 0.5;
    const b = int(r, 2, 8);
    const z = rect ? 0 : pick(r, [1, 1.5, 2] as const);
    const y = int(r, 5, 25) / 10;
    const n = pick(r, [0.012, 0.013, 0.015, 0.02, 0.025] as const);
    const k = pick(r, [500, 1000, 1600, 2000, 2500] as const);
    const out = solveOpenChannel({ shape: rect ? 'rect' : 'trap', mode: 'flow', b, z, y, q: 0, n, s: 1 / k });
    const askR = r() < 0.3;
    const value = askR ? out.section.radius : out.section.discharge;
    const sec = out.section;
    return {
      prompt: [`A ${rect ? 'rectangular' : `trapezoidal (side slope ${z}H : 1V)`} channel has bottom width ${b} m, flows ${y} m deep, Manning's n = ${n} and bed slope 1 in ${k}.`, askR ? 'What is the hydraulic radius R = A/P, in metres?' : "Using Manning's formula Q = (A/n)·R^(2/3)·S^(1/2), what is the discharge in m³/s?"],
      ask: askR ? 'R (m)' : 'Q (m³/s)',
      kind: 'number',
      value,
      tolerance: Math.max(0.005, Math.abs(value) * 0.01),
      answer: ocFmt(value),
      hint: rect ? 'A = b·y and P = b + 2y.' : 'A = (b + z·y)·y and P = b + 2y·√(1 + z²).',
      working: [`A = ${ocFmt(sec.area)} m², P = ${ocFmt(sec.perimeter)} m, R = ${ocFmt(sec.radius)} m.`, `V = (1/${n})·${ocFmt(sec.radius)}^(2/3)·(1/${k})^(1/2) = ${ocFmt(sec.velocity)} m/s, Q = A·V = ${ocFmt(sec.discharge)} m³/s.`],
    };
  },
  digimod(r) {
    const [scheme, m] = pick(r, [
      ['psk', 2],
      ['psk', 4],
      ['psk', 8],
      ['psk', 16],
      ['qam', 16],
      ['qam', 64],
    ] as const);
    const rbK = pick(r, [12, 24, 48, 96, 120, 240] as const);
    const alpha = pick(r, [0, 0.2, 0.25, 0.35, 0.5, 1] as const);
    const out = solveDigiMod({ scheme, m, rb: rbK * 1e3, alpha, ebn0Db: 10, bits: '0' });
    const ask = pick(r, ['baud', 'bw', 'eff', 'dmin'] as const);
    const value = ask === 'baud' ? out.rs / 1e3 : ask === 'bw' ? out.bw / 1e3 : ask === 'eff' ? Math.round(out.eff * 1000) / 1000 : Math.round(out.dmin * 1000) / 1000;
    const shown = ask === 'baud' || ask === 'bw' ? Number(value.toPrecision(6)) : value;
    return {
      prompt:
        ask === 'dmin'
          ? [`A ${out.name} constellation is scaled so that the average symbol energy Es = 1.`, 'What is the minimum distance d_min between two points (3 decimal places)?']
          : [
              `A modem sends ${rbK} kbit/s using ${out.name} with raised-cosine pulses of roll-off α = ${alpha}.`,
              ask === 'baud' ? 'What is the symbol rate, in kbaud?' : ask === 'bw' ? 'What bandwidth does the signal need, in kHz?' : 'What is the spectral efficiency Rb/B, in bit/s/Hz (3 decimal places)?',
            ],
      ask: ask === 'baud' ? 'Symbol rate (kbaud)' : ask === 'bw' ? 'Bandwidth (kHz)' : ask === 'eff' ? 'Spectral efficiency (bit/s/Hz)' : 'd_min',
      kind: 'number',
      value,
      tolerance: ask === 'baud' || ask === 'bw' ? Math.max(0.001, value * 0.002) : 0.002,
      answer: String(shown),
      hint:
        ask === 'dmin'
          ? 'M-PSK points lie on the unit circle, so d_min = 2 sin(π/M). Square M-QAM uses levels ±1, ±3, … scaled by √(2(M − 1)/3), so d_min = √(6/(M − 1)).'
          : 'k = log2 M bits ride on each symbol, so Rs = Rb/k. Raised-cosine pulses need B = Rs(1 + α), and the spectral efficiency is Rb/B.',
      working: [
        `k = log2 ${m} = ${out.k} bits per symbol, Rs = ${rbK} kbit/s ÷ ${out.k} = ${dmUnit(out.rs, 'baud')}.`,
        `B = Rs(1 + α) = ${dmUnit(out.rs, 'baud')} × ${dmSig(1 + alpha)} = ${dmUnit(out.bw, 'Hz')}; Rb/B = ${dmSig(out.eff)} bit/s/Hz.`,
        `d_min at Es = 1: ${scheme === 'psk' ? `2 sin(π/${m})` : `√(6/${m - 1})`} = ${dmSig(out.dmin)}.`,
      ],
    };
  },
  stride(r) {
    const names = ['A', 'B', 'C', 'D'];
    const n = int(r, 2, 4);
    const tickets = Array.from({ length: n }, () => pick(r, [25, 50, 100, 125, 200, 250] as const));
    const big = 10000;
    const quanta = int(r, 6, 12);
    const out = solveStride({ procs: tickets.map((t, i) => ({ name: names[i]!, tickets: t })), quanta, big, seed: 1 });
    const who = int(r, 0, n - 1);
    const row = out.rows[who]!;
    const ask = pick(r, ['stride', 'count', 'pass'] as const);
    const value = ask === 'stride' ? row.stride : ask === 'count' ? row.strideGot : row.finalPass;
    const order = out.steps.map((s) => names[s.run]).join(' ');
    return {
      prompt: [
        `Stride scheduling with L = ${big.toLocaleString('en-IN')}: ${out.rows.map((x) => `${x.name} holds ${x.tickets} tickets`).join(', ')}. Every pass value starts at 0; ties go to the process listed first.`,
        ask === 'stride' ? `What is ${row.name}'s stride?` : ask === 'count' ? `How many of the first ${quanta} quanta does ${row.name} get?` : `What is ${row.name}'s pass value after ${quanta} quanta?`,
      ],
      ask: ask === 'stride' ? `Stride of ${row.name}` : ask === 'count' ? `Quanta for ${row.name}` : `Pass of ${row.name}`,
      kind: 'number',
      value,
      tolerance: 0.001,
      answer: stSig(value),
      hint: 'stride = L ÷ tickets. Each quantum the smallest pass runs and its pass grows by its stride.',
      working: [`Strides: ${out.rows.map((x) => `${x.name} ${stSig(x.stride)}`).join(', ')}.`, `Run order: ${order}.`, `Quanta: ${out.rows.map((x) => `${x.name} ${x.strideGot}`).join(', ')}; final passes ${out.rows.map((x) => `${x.name} ${stSig(x.finalPass)}`).join(', ')}.`],
    };
  },
  rivet(r) {
    const type = pick(r, ['lap1', 'lap2', 'butt2'] as const);
    const t = pick(r, [6, 8, 10, 12, 15, 20] as const);
    const d = pick(r, [14, 17, 20, 23, 25, 27] as const);
    const p = d * pick(r, [2.5, 3, 3.5, 4] as const);
    const n = type === 'lap1' ? 1 : 2;
    const k = type === 'butt2' ? 2 : 1;
    const sigmaT = pick(r, [80, 90, 100, 120] as const);
    const tau = pick(r, [60, 70, 80] as const);
    const sigmaC = pick(r, [120, 150, 160, 180] as const);
    const out = solveRivet({ t, d, p, n, k, sigmaT, tau, sigmaC });
    const ask = pick(r, ['pt', 'ps', 'pc', 'eff'] as const);
    const raw = ask === 'pt' ? out.tearing / 1000 : ask === 'ps' ? out.shearing / 1000 : ask === 'pc' ? out.crushing / 1000 : out.efficiency;
    const value = Number(raw.toPrecision(4));
    const desc = type === 'lap1' ? 'A single riveted lap joint' : type === 'lap2' ? 'A double riveted lap joint' : 'A double riveted butt joint with two cover plates (rivets in double shear)';
    return {
      prompt: [`${desc} joins ${t} mm plates with ${d} mm rivets (hole diameter) at a pitch of ${p} mm.`, `Permissible stresses: tension ${sigmaT} N/mm², shear ${tau} N/mm², crushing ${sigmaC} N/mm².`],
      ask: ask === 'pt' ? 'Tearing strength per pitch (kN)' : ask === 'ps' ? 'Shearing strength per pitch (kN)' : ask === 'pc' ? 'Crushing strength per pitch (kN)' : 'Efficiency of the joint (%)',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, Math.abs(value) * 0.005),
      answer: showRivet(value),
      hint:
        ask === 'pt'
          ? 'Pt = (p − d)·t·σt for one pitch length.'
          : ask === 'ps'
            ? 'Ps = n × (shear planes) × (π/4)d²·τ, with n rivets in one pitch length.'
            : ask === 'pc'
              ? 'Pc = n·d·t·σc.'
              : 'η = least of Pt, Ps and Pc ÷ p·t·σt.',
      working: ask === 'pt' ? [out.lines[1]!] : ask === 'ps' ? [out.lines[2]!] : ask === 'pc' ? [out.lines[3]!] : [out.lines[1]!, out.lines[2]!, out.lines[3]!, out.lines[5]!],
    };
  },
  kruskal(r) {
    const k = pick(r, [3, 3, 4] as const);
    const sizes = Array.from({ length: k }, () => int(r, 3, 5));
    // Distinct whole numbers, so no ties: a different shift per group makes a real difference likely.
    const used = new Set<number>();
    const groups = sizes.map((n, g) =>
      Array.from({ length: n }, () => {
        let v = int(r, 10, 40) + g * int(r, 0, 8);
        while (used.has(v)) v++;
        used.add(v);
        return v;
      }),
    );
    const names = groups.map((_, i) => 'ABCD'[i]!);
    const out = solveKruskal({ names, groups, alpha: 0.05 });
    const g = int(r, 0, k - 1);
    const ask = pick(r, ['h', 'h', 'rank'] as const);
    const value = ask === 'h' ? Number(out.h.toPrecision(4)) : out.groups[g]!.rankSum;
    return {
      prompt: [`Independent samples from ${k} groups: ${names.map((x, i) => `${x}: ${groups[i]!.join(', ')}`).join('; ')}.`, 'Use the Kruskal–Wallis test, ranking all values together (1 = smallest).'],
      ask: ask === 'h' ? 'The statistic H' : `Rank sum R of group ${names[g]}`,
      kind: 'number',
      value,
      tolerance: ask === 'h' ? Math.max(0.005, Math.abs(value) * 0.002) : 0,
      answer: showKruskal(value),
      hint: ask === 'h' ? 'H = 12/(N(N + 1)) × ΣR²/n − 3(N + 1), with R the rank sum of each group.' : 'Put all the values in one ordered list, number them 1, 2, 3 … and add the ranks of this group.',
      working: ask === 'h' ? [...out.lines.slice(2, 2 + k), out.lines[3 + k]!] : [out.lines[2 + g]!],
    };
  },
  hill(r) {
    // A random invertible 2 × 2 key: det must be odd and not a multiple of 13.
    let key = [
      [3, 3],
      [2, 5],
    ];
    for (;;) {
      key = [
        [int(r, 1, 25), int(r, 1, 25)],
        [int(r, 1, 25), int(r, 1, 25)],
      ];
      const d = ((hillDet(key) % 26) + 26) % 26;
      if (d % 2 === 1 && d !== 13) break;
    }
    const word = pick(r, ['HELP', 'CODE', 'DATA', 'BYTE', 'LINK', 'NODE', 'PORT', 'MAIL', 'SEND', 'HASH', 'GATE', 'WIRE'] as const);
    const enc = solveHill({ key, text: word, mode: 'encrypt', order: 'column', pad: 'X' });
    const ask = pick(r, ['enc', 'enc', 'dec', 'inv'] as const);
    const keyText = `K = [${key[0]!.join(' ')}; ${key[1]!.join(' ')}]`;
    const prompt = [`A Hill cipher uses the key ${keyText} with column vectors (C = K·P mod 26) and A = 0, B = 1, …, Z = 25.`];
    if (ask === 'enc')
      return {
        prompt: [...prompt, `Encrypt the plaintext ${word}.`],
        ask: 'Ciphertext',
        kind: 'text',
        answer: enc.output,
        hint: 'Take the letters two at a time as column vectors, multiply by K and reduce each entry mod 26.',
        working: [enc.lines[3]!, enc.lines[4]!],
      };
    if (ask === 'dec') {
      const dec = solveHill({ key, text: enc.output, mode: 'decrypt', order: 'column', pad: 'X' });
      return {
        prompt: [...prompt, `Decrypt the ciphertext ${enc.output}.`],
        ask: 'Plaintext',
        kind: 'text',
        answer: dec.output,
        hint: 'Find K⁻¹ = (det K)⁻¹ · adj K mod 26, then multiply each pair of ciphertext numbers by it.',
        working: [dec.lines[1]!, dec.lines[2]!, dec.lines[3]!, dec.lines[4]!],
      };
    }
    return {
      prompt: [...prompt, 'Decryption needs the inverse of det K modulo 26.'],
      ask: '(det K)⁻¹ mod 26',
      kind: 'number',
      value: enc.detInv,
      tolerance: 0,
      answer: String(enc.detInv),
      hint: 'Reduce det K = ad − bc mod 26, then find the number x from 1 to 25 with det K × x ≡ 1 (mod 26).',
      working: [enc.lines[1]!],
    };
  },
  acbridge(r) {
    const ask = pick(r, ['maxL', 'maxR', 'schC', 'wien'] as const);
    if (ask === 'wien') {
      const R = pick(r, [1000, 2200, 4700, 10000] as const);
      const C = pick(r, [10, 22, 47, 100] as const);
      const R4 = pick(r, [500, 1000, 2000] as const);
      const out = solveAcBridge({ type: 'wien', v: { R1: R, C1: C, R2: R, C2: C, R4 } });
      const value = Number(out.f.toPrecision(4));
      return {
        prompt: [`A Wien bridge has R1 = R2 = ${R} Ω in its two reactive arms, with C1 = C2 = ${C} nF (C1 in series with R1, C2 in parallel with R2).`],
        ask: 'Balance frequency f (Hz)',
        kind: 'number',
        value,
        tolerance: Math.max(0.5, value * 0.005),
        answer: showAcBridge(value),
        hint: 'f = 1/(2π√(R1·R2·C1·C2)), which is 1/(2πRC) when the arms are equal.',
        working: [out.lines[1]!],
      };
    }
    const f = pick(r, [50, 500, 1000, 2000] as const);
    if (ask === 'schC') {
      const R3 = pick(r, [100, 200, 300, 500] as const);
      const C2 = pick(r, [0.1, 0.2, 0.5, 1] as const);
      const R4 = pick(r, [318, 500, 1000, 2000] as const);
      const C4 = pick(r, [10, 20, 50, 100] as const);
      const out = solveAcBridge({ type: 'schering', v: { R3, C2, R4, C4, f } });
      const value = Number((out.unknown.C! * 1e12).toPrecision(4));
      return {
        prompt: [`A Schering bridge balances at ${f} Hz with R3 = ${R3} Ω, standard capacitor C2 = ${C2} nF, and R4 = ${R4} Ω in parallel with C4 = ${C4} nF.`],
        ask: 'Capacitance C1 of the sample (pF)',
        kind: 'number',
        value,
        tolerance: Math.max(0.05, value * 0.005),
        answer: showAcBridge(value),
        hint: 'C1 = C2·R4/R3; it does not depend on C4 or on the frequency.',
        working: [out.lines[2]!],
      };
    }
    const R2 = pick(r, [200, 500, 1000, 2000] as const);
    const R3 = pick(r, [500, 1000, 2000] as const);
    const R4 = pick(r, [500, 1000, 2000, 5000] as const);
    const C4 = pick(r, [50, 100, 200, 500] as const);
    const out = solveAcBridge({ type: 'maxwell', v: { R2, R3, R4, C4, f } });
    const value = Number((ask === 'maxL' ? out.unknown.L! * 1000 : out.unknown.R!).toPrecision(4));
    return {
      prompt: [`A Maxwell inductance–capacitance bridge balances at ${f} Hz with R2 = ${R2} Ω, R3 = ${R3} Ω, and R4 = ${R4} Ω in parallel with C4 = ${C4} nF.`],
      ask: ask === 'maxL' ? 'Inductance Lx of the coil (mH)' : 'Resistance Rx of the coil (Ω)',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, value * 0.005),
      answer: showAcBridge(value),
      hint: ask === 'maxL' ? 'Equate imaginary parts of (Rx + jωLx)(R4 ∥ C4) = R2·R3: Lx = R2·R3·C4.' : 'Equate real parts: Rx = R2·R3/R4.',
      working: [ask === 'maxL' ? out.lines[2]! : out.lines[3]!],
    };
  },
  scoreboard(r) {
    // Three or four floating-point instructions over a few registers, so hazards are likely.
    const regs = ['F0', 'F2', 'F4', 'F6', 'F8'] as const;
    const n = int(r, 3, 4);
    const code: string[] = [];
    for (let i = 0; i < n; i++) {
      if (i === 0 && r() < 0.5) {
        code.push(`L.D ${pick(r, regs)}, ${8 * int(r, 0, 3)}(R1)`);
        continue;
      }
      code.push(`${pick(r, ['ADD.D', 'SUB.D', 'MUL.D', 'MUL.D', 'DIV.D'] as const)} ${pick(r, regs)}, ${pick(r, regs)}, ${pick(r, regs)}`);
    }
    const lat = pick(r, ['1 2 10 40', '1 2 6 20', '1 3 5 12'] as const);
    const units = pick(r, ['1 1 2 1', '1 1 1 1', '1 2 2 1'] as const);
    const out = solveScoreboard(parseScoreboard(code.join('\n'), lat, units).values!);
    const [li, la, lm, ld] = lat.split(' ');
    const [ui, ua, um, ud] = units.split(' ');
    const k = int(r, 1, n - 1);
    const ask = pick(r, ['write', 'read', 'issue', 'total'] as const);
    const row = out.rows[k]!;
    const value = ask === 'total' ? out.total : ask === 'write' ? row.write : ask === 'read' ? row.read : row.issue;
    const stage = { write: 'writes its result', read: 'reads its operands', issue: 'issues' } as const;
    return {
      prompt: [
        `A scoreboard with ${ui} integer, ${ua} add, ${um} multiply and ${ud} divide unit${ud === '1' ? '' : 's'}; execution takes ${li}, ${la}, ${lm} and ${ld} cycles. Issue is in order, one a cycle; a result written in cycle w can be read in cycle w + 1, and a unit is free the cycle after it writes.`,
        ...code.map((c, i) => `${i + 1}. ${c}`),
      ],
      ask: ask === 'total' ? 'Cycle in which the last result is written' : `Cycle in which instruction ${k + 1} ${stage[ask]}`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Fill the table row by row: issue waits for a free unit and no WAW, read waits for RAW sources to be written, execution takes the latency, and write waits until earlier readers of the destination have read it (WAR).',
      working: out.lines.slice(1, ask === 'total' ? n + 1 : k + 2),
    };
  },
  arden(r) {
    // A random complete DFA on A, B, C over {0, 1}, with A as the start state.
    const states = ['A', 'B', 'C'];
    let accept = states.filter(() => r() < 0.4);
    if (!accept.length) accept = [pick(r, states)];
    const lines = ['start: A', `accept: ${accept.join(' ')}`, ...states.flatMap((s) => ['0', '1'].map((x) => `${s} ${x} -> ${pick(r, states)}`))];
    const input = parseArden(lines.join('\n')).values!;
    const out = solveArden(input);
    const d = input.automaton.delta;
    const table = states.map((s) => `${s}: on 0 → ${d[s]!['0']![0]}, on 1 → ${d[s]!['1']![0]}`);
    const target = pick(r, states);
    const sol = out.solutions.find((x) => x.state === target)!;
    const tests = Array.from({ length: 4 }, () => Array.from({ length: int(r, 1, 4) }, () => pick(r, ['0', '1'])).join(''));
    const reach = (t: string) => t.split('').reduce((st, ch) => d[st]![ch]![0]!, 'A');
    const matched = tests.filter((t) => elimReMatches(sol.re, [...t]));
    return {
      prompt: [`A DFA has start state A and accepting state${accept.length === 1 ? '' : 's'} ${accept.join(', ')}.`, ...table, `Solving the state equations with Arden's theorem gives ${target} = ${sol.regex}.`, `How many of these strings does that expression for ${target} match: ${tests.join(', ')}?`],
      ask: 'Number of strings matched',
      kind: 'number',
      value: matched.length,
      tolerance: 0,
      answer: String(matched.length),
      hint: `The expression for a state describes exactly the strings that lead from the start state A to that state, so run each string through the DFA from A and see whether it ends in ${target}.`,
      working: [...out.stages[0]!.equations.map(showArdenEq), ...tests.map((t) => `${t}: ends in ${reach(t)}, so ${reach(t) === target ? 'matched' : 'not matched'}.`)],
    };
  },
  jmgo(r) {
    const ask = pick(r, ['growth', 'jm', 'go'] as const);
    if (ask === 'growth') {
      const gaps = Array.from({ length: int(r, 4, 6) }, (_, i) => int(r, 2, 6) + i * int(r, 0, 4));
      const out = solveJmgo({ model: 'jm', gaps, mission: 10 });
      const value = Number(out.stat.toPrecision(4));
      return {
        prompt: [`Times between successive failures in testing: ${gaps.join(', ')} hours.`, 'Before fitting the Jelinski–Moranda model, check for reliability growth.'],
        ask: 'Σ(i − 1)xᵢ / Σxᵢ',
        kind: 'number',
        value,
        tolerance: Math.max(0.005, value * 0.002),
        answer: showJmgo(value),
        hint: 'Multiply each time by one less than its position (0 for the first), add them up, and divide by the total time. A finite N needs a value above (n − 1)/2.',
        working: [out.lines[1]!],
      };
    }
    if (ask === 'jm') {
      const n = int(r, 10, 30);
      const N = n + int(r, 2, 8);
      const phi = pick(r, [0.002, 0.004, 0.005, 0.008, 0.01] as const);
      const value = Number((1 / (phi * (N - n))).toPrecision(4));
      return {
        prompt: [`Fitting the Jelinski–Moranda model to ${n} failures gives N = ${N} faults at the start and φ = ${phi} per fault per hour.`],
        ask: 'Expected time to the next failure (hours)',
        kind: 'number',
        value,
        tolerance: Math.max(0.05, value * 0.002),
        answer: showJmgo(value),
        hint: 'Each remaining fault adds φ to the failure rate, so after n failures λ = φ(N − n); the mean time to the next failure is 1/λ.',
        working: [`λ = φ(N − n) = ${phi} × (${N} − ${n}) = ${showJmgo(phi * (N - n))} per hour, so 1/λ = ${showJmgo(value)} hours.`],
      };
    }
    const a = int(r, 20, 80);
    const b = pick(r, [0.005, 0.01, 0.02, 0.025] as const);
    const t = pick(r, [20, 50, 100, 150] as const);
    const value = Number((a * -Math.expm1(-b * t)).toPrecision(4));
    return {
      prompt: [`A Goel–Okumoto model has a = ${a} expected failures in all and b = ${b} per hour.`],
      ask: `Expected number of failures in the first ${t} hours, m(${t})`,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, value * 0.002),
      answer: showJmgo(value),
      hint: 'm(t) = a(1 − e^(−bt)): the expected failures rise towards a as testing goes on.',
      working: [`m(${t}) = ${a} × (1 − e^(−${b} × ${t})) = ${showJmgo(value)}.`],
    };
  },
  joinorder(r) {
    // A chain R(a) ⋈ S(a, b) ⋈ T(b) with round numbers.
    const tR = pick(r, [100, 200, 500, 1000] as const);
    const tS = pick(r, [1000, 2000, 5000, 10000] as const);
    const tT = pick(r, [100, 500, 1000, 2000] as const);
    const vRa = pick(r, [10, 50, 100] as const);
    const vSa = pick(r, [20, 100, 500, 1000] as const);
    const vSb = pick(r, [10, 100, 200, 1000] as const);
    const vTb = pick(r, [20, 50, 100] as const);
    const text = `R ${tR} a=${Math.min(vRa, tR)}\nS ${tS} a=${vSa} b=${vSb}\nT ${tT} b=${Math.min(vTb, tT)}`;
    const out = solveJoinOrder(parseJoinOrder(text, 'left').values!);
    const intro = [`Catalogue: T(R) = ${tR}, V(R, a) = ${Math.min(vRa, tR)}; T(S) = ${tS}, V(S, a) = ${vSa}, V(S, b) = ${vSb}; T(T) = ${tT}, V(T, b) = ${Math.min(vTb, tT)}.`, 'Natural joins on the shared attributes; the size of R ⋈ S is T(R)·T(S)/max(V(R, a), V(S, a)).'];
    if (r() < 0.5) {
      const pair = pick(r, ['R,S', 'S,T'] as const);
      const e = out.table.find((t) => t.names.join(',') === pair)!;
      const value = Number(e.size.toPrecision(4));
      return {
        prompt: intro,
        ask: `Estimated size of ${pair.replace(',', ' ⋈ ')} (tuples)`,
        kind: 'number',
        value,
        tolerance: Math.max(0.5, value * 0.002),
        answer: showJo(value).replace(/,/g, ''),
        hint: 'Multiply the two sizes and divide by the larger number of distinct values of the shared attribute.',
        working: [`${pair.replace(',', ' ⋈ ')}: ${showJo(value)} tuples.`],
      };
    }
    const value = Number(out.best.cost.toPrecision(4));
    return {
      prompt: [...intro, 'The cost of a plan is the size of its intermediate result (the first join; the final answer is not counted).'],
      ask: 'Cost of the best left-deep plan (tuples)',
      kind: 'number',
      value,
      tolerance: Math.max(0.5, value * 0.002),
      answer: showJo(value).replace(/,/g, ''),
      hint: 'With three relations every left-deep plan joins two first; the cost is the size of that first join, so find the cheapest pair (a pair with no shared attribute is a cross product).',
      working: [...out.table.filter((t) => t.names.length === 2).map((t) => `${t.names.join(' ⋈ ')}: ${showJo(t.size)}${t.cross ? ' (cross product)' : ''}`), `Best: ${out.best.text}, cost ${showJo(out.best.cost)}.`],
    };
  },
  hall(r) {
    // Four left vertices A–D and four right vertices W–Z, each left vertex with one to three neighbours.
    const R = ['W', 'X', 'Y', 'Z'];
    const left = ['A', 'B', 'C', 'D'];
    const adj: Record<string, string[]> = {};
    for (const u of left) {
      const k = int(r, 1, 3);
      const pool = [...R];
      const ns: string[] = [];
      for (let i = 0; i < k; i++) ns.push(pool.splice(int(r, 0, pool.length - 1), 1)[0]!);
      adj[u] = R.filter((v) => ns.includes(v));
    }
    const right = R.filter((v) => left.some((u) => adj[u]!.includes(v)));
    const out = solveHall({ left, right, adj });
    const lines = left.map((u) => `${u}: ${adj[u]!.join(' ')}`);
    const kind = pick(r, ['size', 'neighbours', 'deficiency'] as const);
    if (kind === 'neighbours') {
      const set = left.filter(() => r() < 0.5);
      if (set.length < 2) set.splice(0, set.length, 'A', 'C');
      const nb = right.filter((v) => set.some((u) => adj[u]!.includes(v)));
      return {
        prompt: ['A bipartite graph, each left vertex with its neighbours:', ...lines],
        ask: `|N(S)| for S = ${showHallSet(set)}`,
        kind: 'number',
        value: nb.length,
        tolerance: 0,
        answer: String(nb.length),
        hint: 'N(S) is every right vertex joined to at least one vertex of S; count each only once.',
        working: [`N(${showHallSet(set)}) = ${showHallSet(nb)}, so |N(S)| = ${nb.length}${nb.length < set.length ? `, less than |S| = ${set.length}: Hall's condition fails` : ''}.`],
      };
    }
    if (kind === 'deficiency')
      return {
        prompt: ['A bipartite graph, each left vertex with its neighbours:', ...lines],
        ask: 'Deficiency: the largest |S| − |N(S)| over all sets S of left vertices (0 if Hall holds)',
        kind: 'number',
        value: out.deficiency,
        tolerance: 0,
        answer: String(out.deficiency),
        hint: 'Look for left vertices that crowd onto few right vertices. The largest matching has 4 − deficiency edges.',
        working: [out.witness ? `${showHallSet(out.witness.set)} has only ${out.witness.neighbours.length} neighbour(s) ${showHallSet(out.witness.neighbours)}: deficiency ${out.deficiency}.` : 'Every set S has |N(S)| ≥ |S|, so the deficiency is 0.', `Largest matching: ${out.size} edges.`],
      };
    return {
      prompt: ['A bipartite graph, each left vertex with its neighbours:', ...lines],
      ask: 'Number of edges in a maximum matching',
      kind: 'number',
      value: out.size,
      tolerance: 0,
      answer: String(out.size),
      hint: 'Match greedily, then look for augmenting paths from an unmatched left vertex to a free right vertex, alternating unmatched and matched edges.',
      working: [...out.steps.map((x) => x.note), `Minimum vertex cover (König): ${showHallSet(out.cover)}, the same size.`],
    };
  },
  ffwave(r) {
    // A clock two slots low, two slots high; inputs change only between slots 1 and 2 of each half.
    const kind = pick(r, ['D', 'T', 'JK'] as const) as FfWaveKind;
    const trigger = pick(r, ['rise', 'fall'] as const);
    const n = 16;
    const clk = Array.from({ length: n }, (_, t) => (t % 4 >= 2 ? 1 : 0) as 0 | 1);
    // Inputs change at odd slots only, never at a clock edge (edges fall on even slots).
    const wave = () => {
      const w: (0 | 1)[] = [];
      let v = int(r, 0, 1) as 0 | 1;
      for (let t = 0; t < n; t++) {
        if (t % 2 === 1 && r() < 0.5) v = (1 - v) as 0 | 1;
        w.push(v);
      }
      return w;
    };
    const a = wave();
    const b = kind === 'JK' ? wave() : [];
    const q0 = int(r, 0, 1) as 0 | 1;
    const out = solveFfWave({ kind, trigger, clk, a, b, q0 });
    const names = kind === 'D' ? ['D'] : kind === 'T' ? ['T'] : ['J', 'K'];
    const prompt = [`A ${trigger === 'rise' ? 'rising' : 'falling'}-edge ${kind} flip-flop starts with Q = ${q0}. One digit per time slot, t = 0 to ${n - 1}:`, `CLK: ${clk.join('')}`, `${names[0]}:   ${a.join('')}`, ...(kind === 'JK' ? [`K:   ${b.join('')}`] : [])];
    const working = out.slots.filter((x) => x.active).map((x) => x.note);
    if (r() < 0.5) {
      const value = out.slots[n - 1]!.q ?? 0;
      return {
        prompt,
        ask: `Q in the last slot, t = ${n - 1} (0 or 1)`,
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: `Find each ${trigger === 'rise' ? 'rising (0 → 1)' : 'falling (1 → 0)'} clock edge and apply the inputs held just before it; Q holds between edges.`,
        working,
      };
    }
    return {
      prompt,
      ask: 'How many times does Q change value?',
      kind: 'number',
      value: out.changes.length,
      tolerance: 0,
      answer: String(out.changes.length),
      hint: 'Q can only change at an active clock edge. Work out Q after each edge and count the edges where it differs from before.',
      working: [...working, `Q = ${out.slots.map((x) => x.q).join('')}, changing at t = ${out.changes.join(', ') || 'none'}.`],
    };
  },
  splay(r) {
    const pool = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];
    const keys: number[] = [];
    const n = int(r, 4, 6);
    while (keys.length < n) {
      const k = pick(r, pool);
      if (!keys.includes(k)) keys.push(k);
    }
    const target = pick(r, keys.slice(0, -1));
    const ops: SplayOp[] = [...keys.map((key) => ({ kind: 'insert' as const, key })), { kind: 'find', key: target }];
    const out = solveSplay(ops);
    const prompt = [`Start with an empty splay tree and insert ${keys.join(', ')} in that order (each new key is splayed to the root).`, `Then find ${target}.`];
    const working = out.steps.map((x) => x.note);
    const kind = pick(r, ['rotations', 'levels', 'left'] as const);
    const root = out.tree!;
    if (kind === 'rotations')
      return {
        prompt,
        ask: `Number of rotations done by find ${target}`,
        kind: 'number',
        value: out.summaries[n]!.rotations,
        tolerance: 0,
        answer: String(out.summaries[n]!.rotations),
        hint: 'Splaying a node at depth d takes exactly d rotations: two for each zig-zig or zig-zag, one for a final zig.',
        working,
      };
    if (kind === 'left' && root.left)
      return {
        prompt,
        ask: `After the find, the key in the left child of the root (${target})`,
        kind: 'number',
        value: root.left.key,
        tolerance: 0,
        answer: String(root.left.key),
        hint: 'Draw the tree after each insert: the new key becomes the root. Then splay the found key up with zig-zig and zig-zag steps.',
        working,
      };
    return {
      prompt,
      ask: 'Number of levels in the tree after the find (a single root is 1 level)',
      kind: 'number',
      value: splayLevels(root),
      tolerance: 0,
      answer: String(splayLevels(root)),
      hint: 'Draw the tree after each insert: the new key becomes the root. Then splay the found key up with zig-zig and zig-zag steps.',
      working,
    };
  },
  failtheory(r) {
    const Sy = pick(r, [250, 300, 350, 400] as const);
    const theory = pick(r, ['mises', 'tresca'] as const);
    const name = theory === 'mises' ? 'von Mises (distortion energy)' : 'Tresca (maximum shear stress)';
    if (r() < 0.6) {
      const sx = 10 * int(r, 2, 15);
      const sy = pick(r, [0, 0, -40, 30, 60] as const);
      const txy = 10 * int(r, 1, 10);
      const out = solveFailTheory({ mode: 'stress', sx, sy, txy, yieldStrength: Sy, nu: 0.3, n: 1 });
      const value = Number(out.rows.find((x) => x.id === theory)!.fos.toPrecision(4));
      const [s1, s2] = failPrincipal(sx, sy, txy);
      return {
        prompt: [`A point in a ductile steel part has σx = ${showFail(sx)} MPa, σy = ${showFail(sy)} MPa and τxy = ${txy} MPa (plane stress). Yield strength Sy = ${Sy} MPa.`],
        ask: `Factor of safety by ${name}`,
        kind: 'number',
        value,
        tolerance: Math.max(0.005, value * 0.004),
        answer: showFail(value),
        hint: theory === 'mises' ? 'σe = √(σ1² − σ1σ2 + σ2²) = √(σx² − σxσy + σy² + 3τxy²); n = Sy/σe.' : 'σe = σmax − σmin with σ3 = 0 counted: the larger of |σ1|, |σ2| and |σ1 − σ2|; n = Sy/σe.',
        working: [`σ1 = ${showFail(s1)} MPa, σ2 = ${showFail(s2)} MPa.`, `σe = ${showFail(out.rows.find((x) => x.id === theory)!.sigmaE)} MPa, n = ${Sy}/σe = ${showFail(value)}.`],
      };
    }
    const M = 100 * int(r, 3, 20);
    const T = 100 * int(r, 2, 20);
    const n = pick(r, [1.5, 2, 2.5, 3] as const);
    const out = solveFailTheory({ mode: 'shaft', moment: M, torque: T, yieldStrength: Sy, nu: 0.3, n });
    const value = Number(out.rows.find((x) => x.id === theory)!.diameter!.toPrecision(4));
    return {
      prompt: [`A solid shaft carries a bending moment M = ${M} N·m and a torque T = ${T} N·m. Yield strength Sy = ${Sy} MPa, factor of safety ${n}.`],
      ask: `Least diameter by ${name} (mm)`,
      kind: 'number',
      value,
      tolerance: Math.max(0.05, value * 0.003),
      answer: showFail(value),
      hint: theory === 'mises' ? 'd³ = (32n / πSy)·√(M² + ¾T²), with M and T in N·mm.' : 'd³ = (32n / πSy)·√(M² + T²), with M and T in N·mm.',
      working: [theory === 'mises' ? `√(M² + ¾T²) = ${showFail(Math.sqrt(M * M + 0.75 * T * T))} N·m.` : `√(M² + T²) = ${showFail(Math.hypot(M, T))} N·m.`, `d = ${showFail(value)} mm.`],
    };
  },
  cfs(r) {
    const names = ['A', 'B', 'C'];
    const n = int(r, 2, 3);
    const nices: number[] = Array.from({ length: n }, () => pick(r, [-5, -2, 0, 0, 1, 2, 5] as const));
    const bursts = Array.from({ length: n }, () => 10 * int(r, 3, 10));
    const latency = pick(r, [24, 48] as const);
    const out = solveCfs({ tasks: names.slice(0, n).map((name, i) => ({ name, nice: nices[i]!, arrival: 0, burst: bursts[i]! })), latency, minGran: 3 });
    const who = int(r, 0, n - 1);
    const name = names[who]!;
    const total = nices.reduce((s, x) => s + cfsWeight(x), 0);
    const ask = pick(r, ['slice', 'vruntime', 'finish'] as const);
    const first = out.slices.find((x) => x.task === who)!;
    const value = Number((ask === 'slice' ? first.slice : ask === 'vruntime' ? first.vrAfter : out.rows[who]!.finish).toPrecision(4));
    return {
      prompt: [
        `CFS on one CPU with sched_latency = ${latency} ms and minimum granularity 3 ms. All tasks arrive at 0 with vruntime 0: ${names
          .slice(0, n)
          .map((x, i) => `${x} nice ${cfsSig(nices[i]!)} (weight ${cfsWeight(nices[i]!)}), burst ${bursts[i]} ms`)
          .join('; ')}. Ties go to the task listed first.`,
        ask === 'slice' ? `What time slice does ${name} get the first time it runs (ms)?` : ask === 'vruntime' ? `What is ${name}'s vruntime after its first slice?` : `At what time does ${name} finish (ms)?`,
      ],
      ask: ask === 'slice' ? `First slice of ${name} (ms)` : ask === 'vruntime' ? `vruntime of ${name}` : `Finish time of ${name} (ms)`,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.002),
      answer: cfsSig(value),
      hint: 'slice = period × w ÷ Σw with period = max(latency, n × granularity); vruntime grows by runtime × 1024 ÷ w; the smallest vruntime runs next.',
      working: [
        `Σw = ${total}; period = ${cfsSig(first.period)} ms; ${name}'s first slice = ${cfsSig(first.period)} × ${cfsWeight(nices[who]!)} ÷ ${first.totalWeight} = ${cfsSig(first.slice)} ms.`,
        `vruntime after it: ${cfsSig(first.vrAfter)}.`,
        `Run order: ${out.slices.map((x) => names[x.task]).join(' ')}; finish times ${out.rows.map((x) => `${x.name} ${cfsSig(x.finish)}`).join(', ')}.`,
      ],
    };
  },
  residue(r) {
    const pool = [-3, -2, -1, 1, 2, 3, 4];
    const a = pick(r, pool);
    const b = pick(r, pool.filter((x) => x !== a));
    const double = r() < 0.4;
    const num = r() < 0.5 ? [int(r, 1, 5)] : [1, int(r, -3, 3)];
    const poles = [
      { at: { re: a, im: 0 }, order: double ? 2 : 1 },
      { at: { re: b, im: 0 }, order: 1 },
    ];
    const radius = pick(r, [1.5, 2.5, 3.5, 5] as const);
    const out = solveResidue({ num, poles, centre: { re: 0, im: 0 }, radius });
    const ask = pick(r, ['res', 'k'] as const);
    const f = `(${residuePolyText(num)}) / ${out.denText}`;
    const value = Number((ask === 'res' ? out.rows[0]!.residue.re : out.overPi.im).toPrecision(4));
    return {
      prompt: [`f(z) = ${f}.`, ask === 'res' ? `What is the residue of f at z = ${a}?` : `∮ f(z) dz round |z| = ${radius}, anticlockwise, equals kπi. What is k?`],
      ask: ask === 'res' ? `Residue at z = ${a}` : 'k',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.002),
      answer: resZText({ re: value, im: 0 }),
      hint: double ? 'At a double pole a: Res = d/dz[(z − a)² f(z)] at z = a. The integral is 2πi × (sum of residues inside), so k = 2 × that sum.' : 'At a simple pole a: Res = (z − a) f(z) at z = a. The integral is 2πi × (sum of residues inside), so k = 2 × that sum.',
      working: [...out.rows.map((x) => x.note), `Sum inside = ${resZText(out.sumInside)}; k = 2 × ${resZText(out.sumInside)} = ${resZText({ re: out.overPi.im, im: 0 })}.`],
    };
  },
  qlearn(r) {
    const alpha = pick(r, [0.1, 0.2, 0.5, 0.8, 1] as const);
    const gamma = pick(r, [0.8, 0.9, 0.95, 1] as const);
    const step = pick(r, [0, -0.04, -0.1, -1] as const);
    const old = int(r, -20, 20) / 10;
    const exit = r() < 0.3;
    const next = exit ? pick(r, [1, -1, 10, -10] as const) : int(r, -10, 30) / 10;
    const ask = pick(r, ['new', 'td'] as const);
    const td = step + gamma * next - old;
    const value = Number((ask === 'new' ? old + alpha * td : td).toPrecision(4));
    const move = pick(r, ['up', 'right', 'down', 'left'] as const);
    return {
      prompt: [
        `Q-learning with α = ${alpha}, γ = ${gamma} and a step reward of ${showFail(step)}. The agent is in cell s with Q(s, ${move}) = ${showFail(old)}, moves ${move} and lands in s′.`,
        exit ? `s′ is an exit worth ${showFail(next)}, so its value is ${showFail(next)}.` : `The largest Q value in s′ is ${showFail(next)}.`,
        ask === 'new' ? `What is the new Q(s, ${move})?` : 'What is the temporal-difference error r + γ max Q(s′, ·) − Q(s, a)?',
      ],
      ask: ask === 'new' ? `New Q(s, ${move})` : 'TD error',
      kind: 'number',
      value,
      tolerance: 0.0006,
      answer: showFail(value),
      hint: 'TD error δ = r + γ · max Q(s′, ·) − Q(s, a); the new Q is Q(s, a) + α · δ.',
      working: [`δ = ${showFail(step)} + ${gamma} × ${showFail(next)} − ${showFail(old)} = ${showFail(Number(td.toPrecision(4)))}.`, `New Q = ${showFail(old)} + ${alpha} × ${showFail(Number(td.toPrecision(4)))} = ${showFail(Number((old + alpha * td).toPrecision(4)))}.`],
    };
  },
  syncgen(r) {
    const v = pick(r, [230, 400, 1000, 2000, 3810, 6350] as const);
    const i = pick(r, [20, 40, 50, 80, 100, 150, 200] as const);
    const ra = int(r, 1, 10) / 10 * (v >= 2000 ? 4 : 1);
    const xs = Number(((v * pick(r, [0.15, 0.2, 0.25, 0.3, 0.4] as const)) / i).toPrecision(3));
    const pf = pick(r, [0.6, 0.7, 0.8, 0.9, 1] as const);
    const kind = pf === 1 ? 'lag' : pick(r, ['lag', 'lead'] as const);
    const phi = Math.acos(pf) * (kind === 'lag' ? 1 : -1);
    const e = syncGenEmf(v, i, ra, xs, phi).e;
    const reg = ((e - v) / v) * 100;
    const value = Number(reg.toPrecision(4));
    const s = Math.sqrt(1 - pf * pf);
    const name = pf === 1 ? 'unity power factor' : `${pf} power factor ${kind === 'lag' ? 'lagging' : 'leading'}`;
    return {
      prompt: [
        `An alternator has a terminal voltage of ${v} V per phase and delivers ${i} A per phase at ${name}.`,
        `Its armature resistance is ${showFail(Number(ra.toPrecision(4)))} Ω and synchronous reactance ${showFail(xs)} Ω per phase.`,
        'Find the voltage regulation by the EMF (synchronous impedance) method, in per cent.',
      ],
      ask: 'Regulation (%)',
      kind: 'number',
      value,
      tolerance: Math.max(0.06, Math.abs(value) * 0.002),
      answer: showFail(value),
      hint: `E = √((V cos φ + I·Ra)² + (V sin φ ${kind === 'lag' ? '+' : '−'} I·Xs)²); regulation = (E − V) ÷ V × 100.`,
      working: [
        `V cos φ + I·Ra = ${showFail(Number((v * pf + i * ra).toPrecision(4)))}; V sin φ ${kind === 'lag' ? '+' : '−'} I·Xs = ${showFail(Number((v * s + (kind === 'lag' ? 1 : -1) * i * xs).toPrecision(4)))}.`,
        `E = ${showFail(Number(e.toPrecision(4)))} V per phase, so regulation = (${showFail(Number(e.toPrecision(4)))} − ${v}) ÷ ${v} × 100 = ${showFail(value)} %.`,
      ],
    };
  },
  playfair(r) {
    const key = pick(r, ['MONARCHY', 'KEYWORD', 'SECURITY', 'NETWORK', 'CIPHER', 'PLAYFAIR', 'ROUTER', 'PACKET'] as const);
    const word = pick(r, ['HELP', 'CODE', 'DATA', 'BYTE', 'LINK', 'NODE', 'PORT', 'MAIL', 'SEND', 'HASH', 'GATE', 'WIRE', 'SAFE', 'LOCK'] as const);
    const enc = solvePlayfair({ key, text: word, mode: 'encrypt' });
    const dec = r() < 0.35;
    const rows = enc.square.map((row) => row.join(' '));
    if (dec)
      return {
        prompt: [`A Playfair cipher uses the key word ${key} (I and J share a cell).`, `Decrypt the ciphertext ${enc.output}.`],
        ask: 'Plaintext',
        kind: 'text',
        answer: word,
        hint: 'Build the 5 × 5 square from the key, then for each pair: same row → move left, same column → move up, otherwise take the other corners of the rectangle.',
        working: [`Key square rows: ${rows.join(' / ')}.`, ...solvePlayfair({ key, text: enc.output, mode: 'decrypt' }).steps.map((s) => s.note)],
      };
    return {
      prompt: [`A Playfair cipher uses the key word ${key} (I and J share a cell).`, `Encrypt the plaintext ${word}.`],
      ask: 'Ciphertext',
      kind: 'text',
      answer: enc.output,
      hint: 'Build the 5 × 5 square from the key, split the word into pairs, then: same row → move right, same column → move down, otherwise take the other corners of the rectangle.',
      working: [`Key square rows: ${rows.join(' / ')}.`, ...enc.steps.map((s) => s.note)],
    };
  },
  convpipe(r) {
    const fluid = pick(r, [
      { name: 'Water', rho: 997, mu: 8.9e-4, k: 0.607, cp: 4180 },
      { name: 'Air', rho: 1.164, mu: 1.872e-5, k: 0.02588, cp: 1007 },
    ] as const);
    const d = pick(r, [0.01, 0.02, 0.025, 0.04, 0.05] as const);
    const v = fluid.name === 'Water' ? pick(r, [0.5, 1, 1.5, 2] as const) : pick(r, [10, 15, 20, 30] as const);
    const heating = r() < 0.5;
    const re = (fluid.rho * v * d) / fluid.mu;
    const pr = (fluid.mu * fluid.cp) / fluid.k;
    const nu = convPipeNu(re, pr, heating);
    const h = (nu * fluid.k) / d;
    const ask = pick(r, ['nu', 'h'] as const);
    const value = Number((ask === 'nu' ? nu : h).toPrecision(4));
    return {
      prompt: [
        `${fluid.name} (ρ = ${fluid.rho} kg/m³, μ = ${fluid.mu} Pa·s, k = ${fluid.k} W/m·K, cp = ${fluid.cp} J/kg·K) flows at ${v} m/s through a ${d * 1000} mm tube and is being ${heating ? 'heated' : 'cooled'}.`,
        'Use Dittus–Boelter: Nu = 0.023 Re^0.8 Pr^n.',
      ],
      ask: ask === 'nu' ? 'Nusselt number Nu' : 'Heat transfer coefficient h (W/m²·K)',
      kind: 'number',
      value,
      tolerance: Math.abs(value) * 0.01,
      answer: showFail(value),
      hint: `Re = ρVD/μ, Pr = μcp/k, n = ${heating ? '0.4 when heating' : '0.3 when cooling'}, then h = Nu·k/D.`,
      working: [`Re = ${showFail(Number(re.toPrecision(4)))}, Pr = ${showFail(Number(pr.toPrecision(4)))}.`, `Nu = 0.023 × Re^0.8 × Pr^${heating ? 0.4 : 0.3} = ${showFail(Number(nu.toPrecision(4)))}; h = Nu·k/D = ${showFail(Number(h.toPrecision(4)))} W/m²·K.`],
    };
  },
  kalman(r) {
    const x0 = int(r, 10, 30);
    const p0 = pick(r, [1, 2, 4, 5, 10] as const);
    const q = pick(r, [0, 0, 0.5, 1] as const);
    const rr = pick(r, [1, 2, 4, 5] as const);
    const z = [x0 + int(r, -4, 4), x0 + int(r, -4, 4)];
    const res = solveKalman({ x0, p0, q, r: rr, z });
    const ask = pick(r, ['x', 'p'] as const);
    const value = Number((ask === 'x' ? res.rows[1]!.x : res.rows[1]!.p).toPrecision(4));
    return {
      prompt: [
        `A one-dimensional Kalman filter tracks a constant value. First guess x₀ = ${x0} with variance P₀ = ${p0}.`,
        `Process noise Q = ${q}, measurement noise R = ${rr}. The measurements are ${z[0]} then ${z[1]}.`,
      ],
      ask: ask === 'x' ? 'Estimate after the second measurement' : 'Variance P after the second measurement',
      kind: 'number',
      value,
      tolerance: Math.max(Math.abs(value) * 0.005, 0.002),
      answer: showFail(value),
      hint: 'For each measurement: P⁻ = P + Q, K = P⁻ ÷ (P⁻ + R), x = x + K(z − x), P = (1 − K)P⁻.',
      working: res.rows.map(
        (w) => `Step ${w.k}: P⁻ = ${showFail(Number(w.pPrior.toPrecision(4)))}, K = ${showFail(Number(w.gain.toPrecision(4)))}, x = ${showFail(Number(w.x.toPrecision(4)))}, P = ${showFail(Number(w.p.toPrecision(4)))}.`,
      ),
    };
  },
  dabble(r) {
    const v = int(r, 20, 255);
    const bits = v.toString(2).padStart(8, '0');
    const res = solveDabble({ bits });
    const ask = pick(r, ['bcd', 'bcd', 'count'] as const);
    const working = [...res.rows.filter((w) => w.action === 'add').map((w) => w.note), `After 8 shifts the register holds ${res.bcd}.`];
    if (ask === 'count')
      return {
        prompt: [`The 8-bit number ${bits} is converted to BCD by double dabble (shift left 8 times, adding 3 to any BCD digit of 5 or more before each shift).`],
        ask: 'How many add-3 corrections are made in total',
        kind: 'number',
        value: res.corrections,
        tolerance: 0,
        answer: String(res.corrections),
        hint: 'Track the hundreds, tens and ones digits shift by shift; before every shift, each digit that is 5 or more gets 3 added.',
        working,
      };
    return {
      prompt: [`Convert the 8-bit number ${bits} to BCD with double dabble.`, 'Give the hundreds, tens and ones digits as three 4-bit groups.'],
      ask: 'BCD (12 bits)',
      kind: 'text',
      answer: res.bcd,
      hint: 'Shift the bits in one at a time from the left; before each shift add 3 to every BCD digit that is 5 or more.',
      working,
    };
  },
  bootstrap(r) {
    if (r() < 0.5) {
      const data = Array.from({ length: pick(r, [4, 5, 6] as const) }, () => int(r, 1, 12));
      if (data.every((v) => v === data[0])) data[0] = data[0]! + 2;
      const n = data.length;
      const mean = data.reduce((s, v) => s + v, 0) / n;
      const ss = data.reduce((s, v) => s + (v - mean) ** 2, 0);
      const value = Number((Math.sqrt(ss / n) / Math.sqrt(n)).toPrecision(4));
      return {
        prompt: [`The data are ${data.join(', ')}.`, 'With very many bootstrap resamples, what standard error of the mean does the bootstrap settle at?'],
        ask: 'Ideal bootstrap standard error of the mean',
        kind: 'number',
        value,
        tolerance: Math.max(value * 0.005, 0.001),
        answer: showFail(value),
        hint: 'The ideal bootstrap SE of the mean is σ̂/√n, where σ̂² = Σ(x − x̄)²/n divides by n, not n − 1.',
        working: [`x̄ = ${showFail(Number(mean.toPrecision(4)))}, Σ(x − x̄)² = ${showFail(Number(ss.toPrecision(4)))}.`, `σ̂ = √(${showFail(Number(ss.toPrecision(4)))} ÷ ${n}) and SE = σ̂ ÷ √${n} = ${showFail(value)}.`],
      };
    }
    const b = pick(r, [20, 40] as const);
    const conf = pick(r, [80, 90] as const);
    const start = int(r, 40, 60);
    const stats = Array.from({ length: b }, () => 0);
    let v = start;
    for (let i = 0; i < b; i++) {
      v += int(r, 0, 2);
      stats[i] = v / 10;
    }
    const { lowerRank, upperRank } = bootRanks(b, conf);
    const end = pick(r, ['lower', 'upper'] as const);
    const value = stats[(end === 'lower' ? lowerRank : upperRank) - 1]!;
    return {
      prompt: [`${b} bootstrap means, sorted: ${stats.map((x) => showFail(x)).join(', ')}.`, `Find the ${end} end of the ${conf} % percentile interval (ranks ⌈B·α/2⌉ and ⌈B·(1 − α/2)⌉).`],
      ask: `${end === 'lower' ? 'Lower' : 'Upper'} end of the interval`,
      kind: 'number',
      value,
      tolerance: 0.001,
      answer: showFail(value),
      hint: `α = ${showFail(Number((1 - conf / 100).toFixed(2)))}; count that many places into the sorted list from the start or end.`,
      working: [`Lower rank ⌈${b} × ${showFail(Number(((1 - conf / 100) / 2).toFixed(3)))}⌉ = ${lowerRank}, upper rank ⌈${b} × ${showFail(Number((1 - (1 - conf / 100) / 2).toFixed(3)))}⌉ = ${upperRank}.`, `The ${end} end is the value at rank ${end === 'lower' ? lowerRank : upperRank}: ${showFail(value)}.`],
    };
  },
  semijoin(r) {
    const nR = int(r, 5, 9);
    const nS = int(r, 3, 6);
    const rv = Array.from({ length: nR }, () => String(int(r, 1, 9)));
    const sv = Array.from({ length: nS }, () => String(int(r, 1, 9)));
    const wR = pick(r, [40, 60, 80, 100] as const);
    const wS = pick(r, [20, 30, 50] as const);
    const wA = pick(r, [2, 4, 5] as const);
    const x = solveSemijoin({ r: rv, s: sv, wR, wS, wA });
    const d = x.projection.length;
    const facts = [`R at site 1 has join values ${rv.join(', ')} (${wR} bytes a tuple).`, `S at site 2 has join values ${sv.join(', ')} (${wS} bytes a tuple); the join attribute is ${wA} bytes.`];
    if (r() < 0.5) {
      const value = x.reducedCount;
      return {
        prompt: [...facts, 'How many tuples of R survive the semijoin R ⋉ S?'],
        ask: 'Tuples in R ⋉ S',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: 'Keep every R tuple whose join value appears anywhere in S. Duplicates in R each count.',
        working: [`π_A(S) = {${x.projection.join(', ')}}.`, `R tuples with a value in that set: ${value} of ${nR}.`],
      };
    }
    const value = x.costs[0]!.total;
    return {
      prompt: [...facts, 'The result is wanted at site 2. How many bytes does the semijoin strategy send in all?'],
      ask: 'Bytes sent by the semijoin strategy',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Send the distinct join values of S to site 1, then send the matching R tuples to site 2.',
      working: [`π_A(S) has ${d} distinct values: ${d} × ${wA} = ${d * wA} bytes.`, `R ⋉ S has ${x.reducedCount} tuples: ${x.reducedCount} × ${wR} = ${x.reducedCount * wR} bytes. Total ${value} bytes.`],
    };
  },
  busarb(r) {
    const roll = r();
    if (roll < 0.2) {
      const n = pick(r, [3, 5, 6, 8, 10, 12, 16] as const);
      const kind = pick(r, ['polling', 'independent'] as const);
      const value = kind === 'polling' ? Math.ceil(Math.log2(n)) + 2 : 2 * n + 1;
      return {
        prompt: [`A bus has ${n} devices and a centralised arbiter.`, `How many control lines ${kind === 'polling' ? 'does polling need' : 'do independent requests need'} (count bus request and bus busy as one line each)?`],
        ask: 'Control lines',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: kind === 'polling' ? 'Polling needs enough count lines to address every device, plus bus request and bus busy.' : 'Each device has its own request and grant line, and all share bus busy.',
        working: [kind === 'polling' ? `⌈log₂ ${n}⌉ = ${value - 2} count lines + 2 = ${value}.` : `2 × ${n} + 1 = ${value}.`],
      };
    }
    const devices = 4;
    const requests = Array.from({ length: int(r, 3, 5) }, () => ({ device: int(r, 1, 4), time: int(r, 0, 4), cycles: int(r, 1, 3) }));
    const policy = pick(r, ['daisy', 'polling'] as const);
    const x = solveBusArb({ devices, requests })[policy];
    const value = Number(x.meanWait.toPrecision(4));
    return {
      prompt: [
        `Four devices share a bus; device 1 is nearest the arbiter. Requests (device, time, cycles): ${requests.map((q) => `(${q.device}, ${q.time}, ${q.cycles})`).join(', ')}.`,
        policy === 'daisy' ? 'With a daisy chain, what is the mean waiting time in cycles?' : 'With polling (the count carries on from the last device served and starts at device 1), what is the mean waiting time in cycles?',
      ],
      ask: 'Mean wait (cycles)',
      kind: 'number',
      value,
      tolerance: 0.011,
      answer: String(value),
      hint: 'Whenever the bus is free, grant one waiting request, hold the bus for its cycles, and record start − request time.',
      working: [`Grants: ${x.grants.map((g) => `D${g.device} at ${g.start} (waited ${g.wait})`).join(', ')}.`, `Mean wait = ${x.grants.reduce((s, g) => s + g.wait, 0)} ÷ ${x.grants.length} = ${value}.`],
    };
  },
  maintindex(r) {
    const volume = pick(r, [250, 400, 800, 1200, 2000, 3500, 6000] as const);
    const complexity = int(r, 2, 25);
    const loc = pick(r, [20, 40, 60, 100, 150, 250, 400] as const);
    const x = solveMaintIndex({ volume, complexity, loc });
    const scaled = r() < 0.3;
    const value = Number((scaled ? x.scaled : x.mi).toFixed(2));
    return {
      prompt: [`A module has Halstead volume V = ${volume}, cyclomatic complexity G = ${complexity} and ${loc} lines of code.`, scaled ? "What is its maintainability index on Visual Studio's 0–100 scale, max(0, MI × 100 ÷ 171)?" : 'What is its maintainability index MI = 171 − 5.2 ln V − 0.23 G − 16.2 ln LOC?'],
      ask: scaled ? 'MI on the 0–100 scale' : 'Maintainability index',
      kind: 'number',
      value,
      tolerance: 0.06,
      answer: String(value),
      hint: 'Use natural logarithms: ln, not log₁₀.',
      working: [`5.2 ln ${volume} = ${(5.2 * Math.log(volume)).toFixed(2)}, 0.23 × ${complexity} = ${(0.23 * complexity).toFixed(2)}, 16.2 ln ${loc} = ${(16.2 * Math.log(loc)).toFixed(2)}.`, `MI = ${x.mi.toFixed(2)}${scaled ? `; × 100 ÷ 171 = ${x.scaled.toFixed(2)}` : ''}.`],
    };
  },
  planar(r) {
    if (r() < 0.5) {
      const v = int(r, 5, 20);
      const c = pick(r, [1, 1, 1, 2, 3] as const);
      const e = int(r, v - c + 1, 3 * v - 6);
      const value = e - v + c + 1;
      return {
        prompt: [`A planar graph has V = ${v} vertices, E = ${e} edges and ${c === 1 ? 'is connected' : `C = ${c} components`}.`, 'How many faces F does every planar drawing of it have, counting the outer face?'],
        ask: 'Faces F',
        kind: 'number',
        value,
        tolerance: 0.01,
        answer: String(value),
        hint: 'Euler: V − E + F = 1 + C, so F = E − V + C + 1.',
        working: [`F = ${e} − ${v} + ${c} + 1 = ${value}.`],
      };
    }
    const v = int(r, 5, 30);
    const g = pick(r, [3, 4, 5, 6] as const);
    const value = Math.floor((g * (v - 2)) / (g - 2));
    return {
      prompt: [`A simple planar graph has V = ${v} vertices and its shortest cycle has ${g} edges (girth ${g}).`, 'What is the largest number of edges it can have by the Euler bound E ≤ g(V − 2)/(g − 2)?'],
      ask: 'Most edges',
      kind: 'number',
      value,
      tolerance: 0.01,
      answer: String(value),
      hint: 'Every face has at least g edges and every edge borders at most 2 faces, so gF ≤ 2E; put that into V − E + F = 2.',
      working: [`${g}(${v} − 2)/${g - 2} = ${Number(((g * (v - 2)) / (g - 2)).toFixed(3))}, rounded down to ${value}.`],
    };
  },
  actrec(r) {
    const n = int(r, 3, 5);
    const names = ['main', 'p', 'q', 'r', 's'].slice(0, n);
    const parent = names.map((_, i) => (i === 0 ? -1 : int(r, 0, i - 1)));
    const nest = names.slice(1).map((nm, i) => `${nm} in ${names[parent[i + 1]!]}`).join(', ');
    let calls = [0];
    for (let tries = 0; tries < 20; tries++) {
      calls = [0];
      for (let k = 0; k < 4; k++) {
        const anc: number[] = [];
        for (let x = calls.at(-1)!; x !== -1; x = parent[x]!) anc.push(x);
        const legal = names.map((_, i) => i).filter((i) => i > 0 && anc.includes(parent[i]!));
        calls.push(pick(r, legal));
      }
      // Prefer a last call that is not into the caller's own child, so links must be followed.
      if (parent[calls[4]!] !== calls[3]) break;
    }
    const x = solveActRec(parseActRec(nest, calls.map((i) => names[i]).join(' ')).values!);
    const top = x.frames.at(-1)!;
    const value = top.access!;
    return {
      prompt: [`Nesting: ${nest}.`, `Calls (frames 1 to 5 from the bottom of the stack): ${calls.map((i) => names[i]).join(' → ')}.`, `Which frame number does the access (static) link of frame 5 (${top.proc}) point to?`],
      ask: 'Frame number',
      kind: 'number',
      value,
      tolerance: 0.01,
      answer: String(value),
      hint: 'The access link points to the newest frame of the procedure the callee is declared in. From the caller, follow depth(caller) − depth(callee) + 1 access links.',
      working: x.frames.slice(1).map((f) => `Frame ${f.n} ${f.proc} (depth ${f.depth}): access link → frame ${f.access}.`),
    };
  },
  ricart(r) {
    const n = int(r, 3, 7);
    const k = int(r, 2, Math.min(4, n));
    const procs: number[] = [];
    while (procs.length < k) {
      const p = int(r, 1, n);
      if (!procs.includes(p)) procs.push(p);
    }
    const reqs = procs.map((p) => `P${p}:${int(r, 1, 6)}`).join(' ');
    const x = solveRicart(parseRicart(String(n), reqs).values!);
    const prompt = [`Ricart–Agrawala with N = ${n} processes. These requests (process:timestamp) are all outstanding together: ${reqs}.`];
    const working = x.entries.map((e) => `${e.turn}. ${e.note}`);
    const ask = pick(r, ['messages', 'turn', 'deferred'] as const);
    if (ask === 'messages') {
      return {
        prompt,
        ask: 'Total messages (requests and replies) for all these entries to the critical section',
        kind: 'number',
        value: x.messages,
        tolerance: 0.01,
        answer: String(x.messages),
        hint: 'Each entry needs N − 1 REQUEST messages and N − 1 REPLY messages, deferred or not.',
        working: [`${k} × 2(${n} − 1) = ${x.messages}.`],
      };
    }
    if (ask === 'turn') {
      const t = int(r, 1, k);
      const e = x.entries[t - 1]!;
      return {
        prompt: [...prompt, `Which process enters the critical section in turn ${t}?`],
        ask: 'Process, such as P3',
        kind: 'text',
        answer: `P${e.proc}`,
        hint: 'The smaller timestamp wins; a tie goes to the smaller process number.',
        working,
      };
    }
    const e = pick(r, x.entries);
    return {
      prompt: [...prompt, `How many of the replies P${e.proc} needs are deferred (sent only when another process leaves the critical section)?`],
      ask: 'Deferred replies',
      kind: 'number',
      value: e.deferredBy.length,
      tolerance: 0.01,
      answer: String(e.deferredBy.length),
      hint: 'A process defers its reply when it is itself requesting with a smaller (timestamp, process number).',
      working,
    };
  },
  weld(r) {
    const P = int(r, 4, 40) * 10;
    const s = pick(r, [5, 6, 8, 10, 12] as const);
    const tau = pick(r, [60, 70, 80, 90, 100] as const);
    const leg = pick(r, [60, 75, 90, 100] as const);
    const a = Math.round(leg * (0.25 + 0.1 * r()) * 10) / 10;
    const b = Math.round((leg - a) * 10) / 10;
    const x = solveWeld({ P, s, tau, a, b, allow: 0 });
    const f = fmtWeld;
    const prompt = [`An angle carries ${P} kN along its centroidal axis and is joined to a plate by two ${s} mm fillet welds along its edges (allowable shear ${tau} N/mm²).`, `Weld A is ${f(a)} mm from the centroidal axis and weld B is ${f(b)} mm from it. Ignore crater allowances.`];
    if (r() < 0.4) {
      return {
        prompt,
        ask: 'Total effective weld length (mm)',
        kind: 'number',
        value: x.total,
        tolerance: Math.max(0.5, x.total * 0.005),
        answer: f(x.total),
        hint: 'Throat t = 0.707 s; each millimetre carries t τ newtons; L = P/(0.707 s τ).',
        working: x.lines.slice(0, 3),
      };
    }
    const which = pick(r, ['A', 'B'] as const);
    const value = which === 'A' ? x.la : x.lb;
    return {
      prompt,
      ask: `Length of weld ${which} (mm)`,
      kind: 'number',
      value,
      tolerance: Math.max(0.5, value * 0.005),
      answer: f(value),
      hint: 'Find L = P/(0.707 s τ), then share it so the moments about the centroid cancel: la × a = lb × b.',
      working: x.lines.slice(0, 4),
    };
  },
  lzw(r) {
    const alphabet = pick(r, [['A', 'B'], ['A', 'B', 'C'], ['X', 'Y']] as const).slice();
    const len = int(r, 6, 10);
    // Repeat a short pattern with a little noise so phrases get reused.
    const pat = Array.from({ length: int(r, 2, 3) }, () => pick(r, alphabet));
    const text = Array.from({ length: len }, (_, i) => (r() < 0.8 ? pat[i % pat.length]! : pick(r, alphabet))).join('');
    const x = solveLzw({ text, alphabet });
    const prompt = [`LZW starts with the dictionary ${alphabet.map((a, i) => `${a} = ${i + 1}`).join(', ')}; new entries get the next codes.`, `Encode "${text}".`];
    const working = x.steps.map((s) => s.note);
    const ask = pick(r, ['count', 'kth', 'dict'] as const);
    if (ask === 'kth' && x.codes.length >= 3) {
      const k = int(r, 2, x.codes.length);
      return {
        prompt,
        ask: `Code number ${k} in the output`,
        kind: 'number',
        value: x.codes[k - 1]!,
        tolerance: 0.01,
        answer: String(x.codes[k - 1]),
        hint: 'Take the longest phrase already in the dictionary, output its code, and add that phrase plus the next symbol.',
        working,
      };
    }
    if (ask === 'dict') {
      return {
        prompt,
        ask: 'Entries in the dictionary at the end (starting symbols included)',
        kind: 'number',
        value: x.dictSize,
        tolerance: 0.01,
        answer: String(x.dictSize),
        hint: 'Every output code except the last adds one entry.',
        working: [...working, `${alphabet.length} + ${x.codes.length} − 1 = ${x.dictSize}.`],
      };
    }
    return {
      prompt,
      ask: 'How many codes are output?',
      kind: 'number',
      value: x.codes.length,
      tolerance: 0.01,
      answer: String(x.codes.length),
      hint: 'Each code stands for the longest phrase already in the dictionary at that point.',
      working: [...working, `Codes: ${x.codes.join(' ')}.`],
    };
  },
  overfit(r) {
    const ask = pick(r, ['pick', 'loo'] as const);
    if (ask === 'pick') {
      const top = int(r, 4, 6);
      const best = int(r, 1, top - 1);
      // Training error falls fast up to the right degree, then slowly; cross-validation error is a
      // little above it and gains a growing penalty past the right degree.
      const trains: number[] = [];
      let tr = int(r, 20, 40);
      for (let d = 0; d <= top; d++) {
        trains.push(Number(tr.toFixed(2)));
        tr *= d < best ? pick(r, [0.25, 0.3, 0.35] as const) : pick(r, [0.75, 0.8, 0.85] as const);
      }
      const tb = trains[best]!;
      const cvs = trains.map((t, d) => Number((1.25 * t + (d > best ? 1.5 * tb * (d - best) ** 2 : 0)).toFixed(2)));
      const rows = trains.map((t) => `training ${t.toFixed(2)}`).map((row, d) => `degree ${d}: ${row}`);
      const table = rows.map((row, d) => `${row}, cross-validation ${cvs[d]!.toFixed(2)}`);
      return {
        prompt: ['Polynomials of degree 0 upward were fitted to the same data. Mean squared errors:', ...table],
        ask: 'Which degree should you pick?',
        kind: 'number',
        value: best,
        tolerance: 0.01,
        answer: String(best),
        hint: 'Training error always falls as the degree rises. Choose by the error on data the model did not see.',
        working: [`The lowest cross-validation error is ${cvs[best]!.toFixed(2)} at degree ${best}.`, `Above degree ${best} the training error still falls but the cross-validation error rises: overfitting.`],
      };
    }
    const n = int(r, 4, 5);
    const ys = Array.from({ length: n }, () => int(r, 1, 9));
    if (new Set(ys).size === 1) ys[0] = ys[0]! + 2;
    const mean = ys.reduce((s, v) => s + v, 0) / n;
    const value = Number(looMeanOverfit(ys).toPrecision(3));
    return {
      prompt: [`The model always predicts the mean of its training points (degree 0). The data y values are ${ys.join(', ')}.`, 'Run leave-one-out cross-validation: leave each point out, predict it by the mean of the others.'],
      ask: 'The leave-one-out mean squared error, to 3 significant figures',
      kind: 'number',
      value,
      tolerance: Math.max(0.001, value * 0.005),
      answer: String(value),
      hint: `Leaving out yᵢ, the mean of the other ${n - 1} points misses yᵢ by n ÷ (n − 1) × (yᵢ − ȳ).`,
      working: [`ȳ = ${showOverfit(mean)}.`, ...ys.map((y) => `Leave out ${y}: the others average ${showOverfit((mean * n - y) / (n - 1))}, error ${showOverfit(y - (mean * n - y) / (n - 1))}.`), `Average of the squared errors = ${value}.`],
    };
  },
  kstest(r) {
    const n = int(r, 5, 6);
    const set = new Set<number>();
    while (set.size < n) set.add(int(r, 1, 99) / 100);
    const data = [...set].sort((a, b) => a - b);
    const x = solveKs({ data, dist: 'uniform', p1: 0, p2: 1, alpha: 0.05 });
    const value = Number(x.d.toPrecision(3));
    return {
      prompt: [`Test whether these ${n} values come from the uniform distribution U(0, 1), where F(x) = x:`, data.join(', ')],
      ask: 'The Kolmogorov–Smirnov statistic D, to 3 significant figures',
      kind: 'number',
      value,
      tolerance: 0.0015,
      answer: String(value),
      hint: 'For the i-th smallest value find i/n − F(x) and F(x) − (i − 1)/n; D is the largest of all of them.',
      working: [
        ...x.rows.map((row) => `x${row.i} = ${row.x}: i/n − F = ${showKs(row.plus)}, F − (i − 1)/n = ${showKs(row.minus)}.`),
        `D = max(D+ = ${showKs(x.dPlus)}, D− = ${showKs(x.dMinus)}) = ${showKs(x.d)}.`,
      ],
    };
  },
  waterhammer(r) {
    const pipe = pick(r, ['rigid', 'elastic', 'elastic'] as const);
    const v = pick(r, [1, 1.2, 1.5, 2, 2.5, 3] as const);
    const l = pick(r, [500, 800, 1000, 1500, 2000, 3000] as const);
    const d = pick(r, [200, 300, 400, 500, 600] as const);
    const t = pick(r, [8, 10, 12, 15] as const);
    const e = pick(r, [100, 120, 200, 210] as const);
    const k = pick(r, [2, 2.1, 2.2] as const);
    const tc = pick(r, [0, 0.5, 1, 4, 6, 10, 15] as const);
    const out = solveWaterHammer({ pipe, v, l, d, t, e, k, tc });
    const value = Number((out.dp / 1000).toPrecision(4));
    const pipeText = pipe === 'rigid' ? 'Treat the pipe as rigid.' : `The pipe is ${d} mm in diameter with ${t} mm thick walls of E = ${e} GPa.`;
    return {
      prompt: [
        `Water (ρ = 1000 kg/m³, K = ${k} GPa) flows at ${v} m/s through a pipe ${l} m long from a reservoir to a valve. ${pipeText}`,
        tc === 0 ? 'The valve is closed instantaneously.' : `The valve is closed in ${tc} s.`,
      ],
      ask: 'The rise in pressure at the valve, in kPa',
      kind: 'number',
      value,
      tolerance: Math.max(0.5, Math.abs(value) * 0.004),
      answer: String(value),
      hint: 'Find c (√(K/ρ) for a rigid pipe, divided by √(1 + KD/(Et)) for an elastic one) and 2L/c. Closing within 2L/c: Δp = ρcV; slower: Δp = ρLV/t.',
      working: out.lines.slice(0, 4),
    };
  },
  maxmin(r) {
    const n = int(r, 3, 5);
    const demands = Array.from({ length: n }, () => int(r, 1, 12));
    const total = demands.reduce((a, b) => a + b, 0);
    const capacity = int(r, Math.max(n, Math.ceil(total * 0.4)), Math.max(n + 1, total - 1));
    const out = solveMaxMin({ capacity, demands, weights: demands.map(() => 1), weighted: false });
    const who = int(r, 0, n - 1);
    const value = Number(out.alloc[who]!.toPrecision(4));
    return {
      prompt: [`A link of capacity ${capacity} Mb/s is shared by flows ${out.names.join(', ')} asking for ${demands.join(', ')} Mb/s.`],
      ask: `Flow ${out.names[who]}'s max-min fair share, in Mb/s (to 4 significant figures)`,
      kind: 'number',
      value,
      tolerance: 0.002,
      answer: String(value),
      hint: 'Split what is left equally among the flows still waiting; any flow asking for no more than that share gets its demand and leaves. Repeat.',
      working: [...out.rounds.map((x) => x.text), `${out.names[who]} gets ${showMaxMin(out.alloc[who]!)}.`],
    };
  },
  ceamp(r) {
    let parsed = parseCeAmp('approx', true, '12', '47', '10', '2.2', '1', '0', '0', '100');
    for (let k = 0; k < 50; k++) {
      const vcc = pick(r, [10, 12, 15, 18, 20, 22] as const);
      const r1 = pick(r, [33, 39, 47, 56, 68, 82] as const);
      const r2 = pick(r, [6.8, 8.2, 10, 12, 15] as const);
      const rc = pick(r, [1.5, 2.2, 3.3, 4.7, 5.6, 6.8] as const);
      const re = pick(r, [0.68, 1, 1.2, 1.5, 2.2] as const);
      const rl = pick(r, [0, 0, 4.7, 10] as const);
      const beta = pick(r, [80, 100, 120, 150] as const);
      const bypassed = pick(r, [true, true, false] as const);
      const p = parseCeAmp('approx', bypassed, String(vcc), String(r1), String(r2), String(rc), String(re), String(rl), '0', String(beta));
      if (p.values) {
        const vce = solveCeAmp(p.values).vce;
        if (vce >= 1) {
          parsed = p;
          break;
        }
      }
    }
    const x = parsed.values!;
    const out = solveCeAmp(x);
    const value = Number(out.av.toPrecision(4));
    return {
      prompt: [
        `A voltage-divider biased common-emitter amplifier has VCC = ${x.vcc} V, R1 = ${x.r1} kΩ, R2 = ${x.r2} kΩ, RC = ${x.rc} kΩ, RE = ${x.re} kΩ ${x.bypassed ? '(bypassed by a capacitor)' : '(not bypassed)'} and β = ${x.beta}${x.rl > 0 ? `, driving a ${x.rl} kΩ load` : ', with no load'}.`,
        'Use the approximate method (VB from the divider, VBE = 0.7 V) and re = 26 mV / IE.',
      ],
      ask: 'The voltage gain Av (negative for the inversion)',
      kind: 'number',
      value,
      tolerance: Math.max(0.05, Math.abs(value) * 0.005),
      answer: String(value),
      hint: x.bypassed ? 'IE = (VB − 0.7)/RE, re = 26 mV/IE, then Av = −(RC ‖ RL)/re.' : 'IE = (VB − 0.7)/RE, re = 26 mV/IE, then Av = −(RC ‖ RL)/(re + RE).',
      working: out.lines.slice(0, 6),
    };
  },
  ckmetrics(r) {
    const pool = ['Account', 'Saving', 'Current', 'Loan', 'Bank', 'Customer', 'Branch', 'Card'];
    const n = int(r, 5, 7);
    const names = pool.slice(0, n);
    const lines = names.map((nm, i) => {
      const parent = i > 0 && r() < 0.6 ? names[int(r, 0, i - 1)] : null;
      const uses = names.filter((_, j) => j !== i && r() < 0.22);
      return `${nm}${parent ? ` : ${parent}` : ''} ; ${int(r, 1, 9)}${uses.length ? ` ; ${uses.join(', ')}` : ''}`;
    });
    const out = solveCk(parseCk(lines.join('\n')).values!);
    const metric = pick(r, ['DIT', 'NOC', 'CBO'] as const);
    const row = out.rows[int(r, 0, n - 1)]!;
    const value = metric === 'DIT' ? row.dit : metric === 'NOC' ? row.noc : row.cbo;
    return {
      prompt: ['Classes, one per line as Name : Parent ; WMC ; classes it uses:', ...lines],
      ask: `The ${metric} of ${row.name}`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        metric === 'DIT'
          ? 'Count the steps from the class up its chain of parents to a root class (a root has DIT 0).'
          : metric === 'NOC'
            ? 'Count the classes that name it as their direct parent.'
            : 'Count the other classes it uses or that use it, each once; inheritance does not count.',
      working: out.lines.slice(1),
    };
  },
  impinv(r) {
    const a = pick(r, [1, 2, 3, 5, 10] as const);
    const k = pick(r, [1, 2, 5, 10] as const);
    const t = pick(r, [0.05, 0.1, 0.2, 0.5] as const);
    const out = solveImpInv({ num: [k], den: [1, a], t, omega: 1, scaleT: true });
    const kind = pick(r, ['pole', 'b0', 'h2', 'dc'] as const);
    const value = Number((kind === 'pole' ? out.zPoles[0]!.re : kind === 'b0' ? out.b[0]! : kind === 'h2' ? out.samples[2]!.digital : out.dcD).toPrecision(4));
    return {
      prompt: [
        `H(s) = ${k}/(s + ${a}) is turned into a digital filter by impulse invariance with h[n] = T·hₐ(nT) and T = ${t} s.`,
        kind === 'pole'
          ? 'Where is the digital pole on the real axis?'
          : kind === 'b0'
            ? 'Writing H(z) = b0/(1 + a1·z⁻¹), what is b0?'
            : kind === 'h2'
              ? 'What is the sample h[2]?'
              : 'What is the digital DC gain H(z = 1)?',
      ],
      ask: kind === 'pole' ? 'Pole z' : kind === 'b0' ? 'b0' : kind === 'h2' ? 'h[2]' : 'H(z = 1)',
      kind: 'number',
      value,
      tolerance: Math.max(0.0005, Math.abs(value) * 0.002),
      answer: String(value),
      hint:
        kind === 'pole'
          ? 'The pole s = p maps to z = e^(pT).'
          : kind === 'b0'
            ? 'hₐ(t) = k·e^(−at), so each term k/(s + a) becomes T·k/(1 − e^(−aT)z⁻¹).'
            : kind === 'h2'
              ? 'h[n] = T·k·e^(−a·n·T).'
              : 'Put z = 1: T·k/(1 − e^(−aT)).',
      working: out.lines.slice(2, 8),
    };
  },
  revolve(r) {
    // A line, kx², a constant or an arch k·x(h − x), turned about the x-axis (discs) or the y-axis (shells).
    const kind = pick(r, ['line', 'square', 'arch'] as const);
    let coeffs: number[];
    let a = 0;
    let b: number;
    if (kind === 'line') {
      coeffs = [int(r, 0, 3), int(r, 1, 3)];
      a = int(r, 0, 2);
      b = a + int(r, 1, 3);
    } else if (kind === 'square') {
      coeffs = [0, 0, int(r, 1, 3)];
      b = int(r, 1, 3);
    } else {
      const h = int(r, 2, 4);
      const k = int(r, 1, 2);
      coeffs = [0, k * h, -k];
      b = h;
    }
    const axis = pick(r, ['x', 'y'] as const);
    const out = solveRevolve({ coeffs, a, b, axis });
    const value = Number(out.vOverPi.toPrecision(4));
    return {
      prompt: [`The region between y = ${showRevolvePoly(coeffs)} and the x-axis from x = ${a} to x = ${b} is turned once about the ${axis}-axis.`],
      ask: 'The volume of the solid, as a multiple of π (give V ÷ π)',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.003),
      answer: String(value),
      hint: axis === 'x' ? 'Discs: V = π ∫ f(x)² dx, so V ÷ π = ∫ f(x)² dx from a to b.' : 'Shells: V = 2π ∫ x f(x) dx, so V ÷ π = 2 ∫ x f(x) dx from a to b.',
      working: out.lines,
    };
  },
  secded(r) {
    const kind = pick(r, ['k', 'check', 'syndrome', 'overall'] as const);
    if (kind === 'k') {
      const m = pick(r, [5, 8, 12, 16, 24, 32, 48, 64] as const);
      const k = secdedCheckBits(m);
      return {
        prompt: [`A memory stores ${m}-bit data words with a SEC-DED code (a Hamming code plus one overall parity bit).`, 'How many bits does each stored word take in all?'],
        ask: 'Bits per stored word',
        kind: 'number',
        value: m + k + 1,
        tolerance: 0,
        answer: String(m + k + 1),
        hint: 'Find the fewest check bits k with 2^k ≥ m + k + 1, then add 1 for the overall parity bit.',
        working: [`2^${k} = ${2 ** k} ≥ ${m} + ${k} + 1 = ${m + k + 1}, so k = ${k}.`, `${m} + ${k} + 1 = ${m + k + 1} bits.`],
      };
    }
    const m = pick(r, [4, 8] as const);
    const data = Array.from({ length: m }, () => (r() < 0.5 ? 0 : 1));
    const clean = solveSecded({ data, flips: [] });
    const d = data.join('');
    if (kind === 'check' || kind === 'overall') {
      const c = kind === 'check' ? pick(r, clean.checks) : null;
      const value = c ? c.bit : clean.overallBit;
      return {
        prompt: [`The data ${d} is stored with a SEC-DED code: even-parity check bits at positions 1, 2, 4, 8…, data bits in the other positions left to right, and an overall parity bit P at position ${clean.total}.`, c ? `What is check bit C${c.weight}?` : 'What is the overall parity bit P?'],
        ask: c ? `C${c.weight}` : 'P',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: c ? `C${c.weight} makes even parity over the positions whose number has the ${c.weight}s bit set.` : 'P makes the whole word, check bits included, have an even number of 1s.',
        working: clean.lines.slice(2, 3 + clean.checks.length),
      };
    }
    const flip = int(r, 1, clean.n);
    const out = solveSecded({ data, flips: [flip] });
    return {
      prompt: [`The data ${d} was stored with a SEC-DED code (check bits at 1, 2, 4, 8…, even parity, P at position ${clean.total}) as ${clean.written.join('')}.`, `It is read back as ${out.received.join('')}.`, 'What is the syndrome, as a decimal number?'],
      ask: 'Syndrome',
      kind: 'number',
      value: out.syndrome,
      tolerance: 0,
      answer: String(out.syndrome),
      hint: 'Recompute each check bit over the received word; the failing checks, read as a binary number C8 C4 C2 C1, give the syndrome.',
      working: out.lines.slice(2, out.lines.length),
    };
  },
  primality(r) {
    const kind = pick(r, ['pow', 's', 'x0', 'fermat'] as const);
    if (kind === 'pow') {
      const a = int(r, 2, 9);
      const e = int(r, 10, 60);
      const n = pick(r, [13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53] as const);
      const value = powMod(a, e, n);
      return {
        prompt: [`Use square-and-multiply to find ${a}^${e} mod ${n}.`],
        ask: `${a}^${e} mod ${n}`,
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: `Write ${e} in binary (${e.toString(2)}); for each bit from the top, square the running value, and multiply by ${a} when the bit is 1, reducing mod ${n} each time.`,
        working: [`${e} = ${e.toString(2)} in binary.`, `${a}^${e} mod ${n} = ${value}.`],
      };
    }
    const n = pick(r, [341, 561, 645, 1105, 1729, 2047, 2465, 97, 101, 113, 257, 401, 433] as const);
    const a = pick(r, [2, 3, 5, 7] as const);
    const out = solvePrimality({ n, bases: [a] });
    if (kind === 's') {
      return {
        prompt: [`Miller–Rabin on n = ${n} writes n − 1 = 2^s × d with d odd.`, 'What is s?'],
        ask: 's',
        kind: 'number',
        value: out.s,
        tolerance: 0,
        answer: String(out.s),
        hint: 'Halve n − 1 until it is odd; s counts the halvings.',
        working: [out.lines[0]!],
      };
    }
    const value = kind === 'x0' ? out.bases[0]!.seq[0]! : out.bases[0]!.fermat;
    return {
      prompt: kind === 'x0' ? [`Miller–Rabin on n = ${n} with base ${a}: n − 1 = 2^${out.s} × ${out.d}.`, `What is x0 = ${a}^${out.d} mod ${n}?`] : [`Fermat test of n = ${n} with base ${a}.`, `What is ${a}^${n - 1} mod ${n}?`],
      ask: kind === 'x0' ? 'x0' : `${a}^${n - 1} mod ${n}`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: kind === 'x0' ? `Raise ${a} to the odd part d by square-and-multiply, reducing mod ${n} after every step.` : 'Square-and-multiply on the binary digits of n − 1, reducing mod n each step. A prime always gives 1.',
      working: out.lines.slice(0, 3),
    };
  },
  bcdadder(r) {
    const digits = int(r, 2, 3);
    const a = int(r, 10 ** (digits - 1), 10 ** digits - 1);
    const b = int(r, 10 ** (digits - 1), 10 ** digits - 1);
    const out = solveBcdAdder({ a: String(a), b: String(b), carryIn: 0 });
    const kind = pick(r, ['count', 'raw', 'carry'] as const);
    const st = out.stages[1]!;
    const value = kind === 'count' ? out.corrections : kind === 'raw' ? st.raw : out.stages[0]!.cout;
    return {
      prompt: [
        `${a} + ${b} is added by a BCD adder: one 4-bit binary adder per decimal digit, with 0110 added when a stage's sum is above 9.`,
        kind === 'count' ? 'How many digit stages add the 0110 correction?' : kind === 'raw' ? 'What does the tens stage’s binary adder output before any correction, as a decimal number (carry in included)?' : 'What is the carry from the units stage into the tens stage?',
      ],
      ask: kind === 'count' ? 'Stages corrected' : kind === 'raw' ? 'Tens stage sum before correction' : 'Carry into the tens stage',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Work from the units digit: add the two digits and the carry in; if the result is above 9, add 6 (0110) and carry 1.',
      working: out.stages.map((x) => x.note),
    };
  },
  lalr(r) {
    const g = pick(r, ['S -> C C\nC -> c C | d', 'S -> L = R | R\nL -> * R | id\nR -> L', 'S -> a S b | ε', 'S -> A a | b A c | d c | b d a\nA -> d', 'S -> a A d | b B d | a B e | b A e\nA -> c\nB -> c', 'S -> A A\nA -> a A | b', 'S -> ( S ) | x'] as const);
    const out = solveLalr(parseLalr(g).values!);
    const kind = pick(r, ['lr1', 'lalr', 'merged'] as const);
    const merged = out.lalr.filter((x) => x.members.length > 1).length;
    const value = kind === 'lr1' ? out.lr1.length : kind === 'lalr' ? out.lalr.length : merged;
    return {
      prompt: ['For the grammar', ...g.split('\n'), kind === 'lr1' ? "how many item sets are in the canonical LR(1) collection (with the augmented S' → S)?" : kind === 'lalr' ? 'how many states does the LALR(1) parser have?' : 'how many groups of LR(1) item sets share a core and are merged for LALR(1)?'],
      ask: kind === 'lr1' ? 'LR(1) item sets' : kind === 'lalr' ? 'LALR(1) states' : 'Merged groups',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Start from closure([S\' → • S, $]); lookaheads of new items come from FIRST of what follows the nonterminal, then the old lookahead. Merge sets whose items are the same apart from lookaheads.',
      working: [out.answer, ...out.lalr.filter((x) => x.members.length > 1).map((x) => `States ${x.members.join(' and ')} share a core and merge into ${x.label}.`)],
    };
  },
  aries(r) {
    // A small log: updates by T1–T3 on P1–P4, T1 commits, an optional checkpoint, then a crash.
    const log: { lsn: number; kind: 'update' | 'commit' | 'checkpoint'; txn?: string; page?: string }[] = [];
    let lsn = 0;
    const cpAt = int(r, 3, 5);
    const committer = pick(r, ['T1', 'T2', 'T3'] as const);
    let committed = false;
    for (let i = 0; i < 8; i++) {
      lsn += 10;
      if (i === cpAt) log.push({ lsn, kind: 'checkpoint' });
      else if (!committed && i >= 3 && log.some((x) => x.txn === committer) && r() < 0.5) {
        log.push({ lsn, kind: 'commit', txn: committer });
        committed = true;
      } else {
        const txn = committed ? pick(r, (['T1', 'T2', 'T3'] as const).filter((t) => t !== committer)) : pick(r, ['T1', 'T2', 'T3'] as const);
        log.push({ lsn, kind: 'update', txn, page: pick(r, ['P1', 'P2', 'P3', 'P4'] as const) });
      }
    }
    const firstPage = log.find((x) => x.page)!.page!;
    const disk: Record<string, number> = { [firstPage]: log.find((x) => x.page === firstPage)!.lsn };
    const out = solveAries({ log, disk });
    const kind = pick(r, ['redoLsn', 'redone', 'clrs', 'dirty'] as const);
    const value = kind === 'redoLsn' ? (out.redoLsn ?? 0) : kind === 'redone' ? out.redo.filter((x) => x.redone).length : kind === 'clrs' ? out.undo.filter((x) => x.kind === 'CLR').length : out.dirty.length;
    const text = log.map((x) => (x.kind === 'checkpoint' ? `${x.lsn} checkpoint` : x.kind === 'commit' ? `${x.lsn} ${x.txn} commit` : `${x.lsn} ${x.txn} update ${x.page}`));
    return {
      prompt: ['The system crashes after this log (no end records were written):', ...text, `On disk, ${firstPage} has pageLSN ${disk[firstPage]}; every other page was never written (pageLSN 0).`, kind === 'redoLsn' ? 'At which LSN does the ARIES redo pass start?' : kind === 'redone' ? 'How many updates does the redo pass actually apply?' : kind === 'clrs' ? 'How many compensation log records (CLRs) does the undo pass write?' : 'How many pages are in the dirty page table after the analysis pass?'],
      ask: kind === 'redoLsn' ? 'Redo starts at LSN' : kind === 'redone' ? 'Updates redone' : kind === 'clrs' ? 'CLRs written' : 'Dirty pages',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Analysis builds the transaction table and the dirty page table (recLSN = first update of a page). Redo starts at the smallest recLSN and skips an update already on disk. Undo writes one CLR per update of a transaction that never committed.',
      working: [out.answer, ...out.redo.map((x) => `${x.lsn}: ${x.redone ? 'redo' : 'skip'}, ${x.reason}`)],
    };
  },
  chaining(r) {
    // A layered Horn KB over A–H: two or three facts, then rules whose premises come from earlier symbols.
    const S = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const nf = int(r, 2, 3);
    const facts = S.slice(0, nf);
    const rules: { premises: string[]; conclusion: string }[] = [];
    for (let i = nf; i < S.length; i++) {
      const k = int(r, 1, 2);
      const from = S.slice(0, i);
      const premises = [...new Set(Array.from({ length: k }, () => pick(r, from)))];
      // Now and then a premise nobody can prove, so some symbols stay unknown.
      if (r() < 0.2) premises.push('Z');
      rules.push({ premises, conclusion: S[i]! });
    }
    const out = solveChaining({ facts, rules, query: 'H' });
    const kind = pick(r, ['derived', 'entails', 'goals'] as const);
    const value = kind === 'derived' ? out.known.length - facts.length : kind === 'entails' ? (out.fcEntails ? 1 : 0) : out.bcGoals.length;
    return {
      prompt: ['Knowledge base:', `Facts: ${facts.join(', ')}.`, ...rules.map((x, i) => `Rule ${i + 1}: ${x.premises.join(' ∧ ')} → ${x.conclusion}`), kind === 'derived' ? 'How many new symbols does forward chaining derive (facts not counted)?' : kind === 'entails' ? 'Does the KB entail H? Type 1 for yes, 0 for no.' : 'Backward chaining on the query H tries rules in order, depth first. How many different symbols does it set as goals (H included)?'],
      ask: kind === 'derived' ? 'New symbols derived' : kind === 'entails' ? 'Entails H (1 or 0)' : 'Different goals',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: kind === 'goals' ? 'Start from H, try its rule, and make each premise a goal in turn, left to right; a fact ends a branch, Z has no rule and fails it.' : 'Start from the facts and fire every rule whose premises are all known, until nothing new appears. Z is never known.',
      working: [out.answer, ...out.fc.map((x) => x.note)],
    };
  },
  rosette(r) {
    const kind = pick(r, ['rect', 'rect', 'delta'] as const);
    const ea = int(r, -6, 12) * 50;
    const eb = int(r, -6, 12) * 50;
    const ec = int(r, -6, 12) * 50;
    const e = pick(r, [70, 105, 200, 210] as const);
    const nu = pick(r, [0.25, 0.3, 0.33] as const);
    const out = solveRosette({ kind, ea, eb, ec, e, nu });
    const ask = pick(r, ['e1', 'e2', 'gmax', 's1'] as const);
    const raw = ask === 'e1' ? out.e1 : ask === 'e2' ? out.e2 : ask === 'gmax' ? out.gmax : out.s1;
    const value = Number(raw.toPrecision(4));
    const angles = kind === 'rect' ? '0°, 45° and 90°' : '0°, 60° and 120°';
    return {
      prompt: [
        `A ${kind === 'rect' ? 'rectangular' : 'delta'} strain rosette has gauges a, b and c at ${angles} from the x axis. They read εa = ${ea} µε, εb = ${eb} µε and εc = ${ec} µε.`,
        `The material has E = ${e} GPa and ν = ${nu}, in plane stress.`,
      ],
      ask: ask === 'e1' ? 'The major principal strain ε1, in µε' : ask === 'e2' ? 'The minor principal strain ε2, in µε' : ask === 'gmax' ? 'The largest in-plane shear strain γmax, in µε' : 'The major principal stress σ1, in MPa',
      kind: 'number',
      value,
      tolerance: Math.max(0.5, Math.abs(value) * 0.004),
      answer: String(value),
      hint:
        kind === 'rect'
          ? 'εx = εa, εy = εc, γxy = 2εb − εa − εc. Then C = (εx + εy)/2, R = √(((εx − εy)/2)² + (γxy/2)²), ε1,2 = C ± R, γmax = 2R, σ1 = E(ε1 + νε2)/(1 − ν²).'
          : 'εx = εa, εy = (2εb + 2εc − εa)/3, γxy = 2(εb − εc)/√3. Then C = (εx + εy)/2, R = √(((εx − εy)/2)² + (γxy/2)²), ε1,2 = C ± R, γmax = 2R, σ1 = E(ε1 + νε2)/(1 − ν²).',
      working: [out.answer, ...out.lines],
    };
  },
  insulation(r) {
    const shape = pick(r, ['cylinder', 'cylinder', 'sphere'] as const);
    const r1 = pick(r, [1, 1.5, 2.5, 4, 5, 10, 25] as const);
    const t = pick(r, [2, 3, 5, 10, 20] as const);
    const k = pick(r, [0.04, 0.05, 0.1, 0.15, 0.2] as const);
    const h = pick(r, [5, 8, 10, 12, 20] as const);
    const ti = pick(r, [60, 80, 100, 150] as const);
    const tinf = pick(r, [20, 25, 30] as const);
    const out = solveInsulation({ shape, r1, t, k, h, ti, tinf });
    const ask = pick(r, ['rc', 'q', 'q'] as const);
    const value = Number((ask === 'rc' ? out.rc : out.q).toPrecision(4));
    const what = shape === 'cylinder' ? `A pipe of outer radius ${r1} mm` : `A spherical vessel of outer radius ${r1} mm`;
    return {
      prompt: [
        `${what} has its surface at ${ti} °C in air at ${tinf} °C, with h = ${h} W/m²·K outside.`,
        `It is covered with ${t} mm of insulation of k = ${k} W/m·K. Ignore the wall's own resistance and radiation.`,
      ],
      ask: ask === 'rc' ? 'The critical radius of insulation, in mm' : shape === 'cylinder' ? 'The heat loss per metre of pipe with the insulation, in W/m' : 'The heat loss with the insulation, in W',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.004),
      answer: String(value),
      hint:
        shape === 'cylinder'
          ? 'r_c = k/h. Per metre, R = ln(r2/r1)/(2πk) + 1/(2π r2 h) with radii in metres, and Q = (Ti − T∞)/R.'
          : 'r_c = 2k/h. R = (1/r1 − 1/r2)/(4πk) + 1/(4π r2² h) with radii in metres, and Q = (Ti − T∞)/R.',
      working: [out.answer, ...out.lines],
    };
  },
  ecc(r) {
    const curve = pick(r, [
      { p: 17, a: 2, b: 2, gx: 5, gy: 1 },
      { p: 23, a: 1, b: 1, gx: 3, gy: 10 },
      { p: 11, a: 1, b: 6, gx: 2, gy: 7 },
      { p: 29, a: 4, b: 20, gx: 1, gy: 5 },
    ] as const);
    let out = solveEcc({ ...curve, ka: 2, kb: 3 });
    // Try keys until neither public point nor the secret is O.
    for (let i = 0; i < 40; i++) {
      out = solveEcc({ ...curve, ka: int(r, 2, 6), kb: int(r, 2, 6) });
      if (out.pubA && out.shared) break;
    }
    const { p, a, b, gx, gy, ka, kb } = out.input;
    const ask = pick(r, ['x', 'y', 'secret', 'order'] as const);
    const value = ask === 'order' ? out.order : ask === 'secret' ? out.shared!.x : ask === 'x' ? out.pubA!.x : out.pubA!.y;
    return {
      prompt: [
        `The curve y² = x³ + ${a === 1 ? '' : a}x + ${b} (mod ${p}) has the base point G = (${gx}, ${gy}).`,
        ...(ask === 'order' ? [] : ask === 'secret' ? [`Alice's private key is ${ka} and Bob's is ${kb}.`] : [`Alice's private key is ${ka}, so her public key is A = ${ka}G.`]),
      ],
      ask: ask === 'order' ? 'The order of G (the smallest n > 0 with nG = O)' : ask === 'secret' ? 'The x-coordinate of their shared secret point' : `The ${ask}-coordinate of A`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'λ = (y2 − y1)/(x2 − x1) to add, or (3x² + a)/(2y) to double, dividing by multiplying with the inverse mod p. Then x3 = λ² − x1 − x2 and y3 = λ(x1 − x3) − y1.',
      working: [...(ask === 'order' ? [] : out.steps.map((s) => `${s.multiple}G: ${s.note}`)), ...out.lines],
    };
  },
  arithcode(r) {
    const model = pick(r, [
      { text: 'A 0.5, B 0.25, C 0.25', symbols: ['A', 'B', 'C'], weights: [2, 1, 1] },
      { text: 'A 0.6, B 0.2, C 0.2', symbols: ['A', 'B', 'C'], weights: [3, 1, 1] },
      { text: 'A 0.5, B 0.3, C 0.2', symbols: ['A', 'B', 'C'], weights: [5, 3, 2] },
      { text: 'A 0.8, B 0.2', symbols: ['A', 'B'], weights: [4, 1] },
    ] as const);
    const message = Array.from({ length: 3 }, () => pick(r, model.symbols)).join('');
    const out = solveArithCode({ message, symbols: [...model.symbols], weights: [...model.weights] });
    const ask = pick(r, ['low', 'high', 'width'] as const);
    const answer = out[ask];
    return {
      prompt: [`An arithmetic coder starts with [0, 1) and gives each symbol its slice in this order: ${model.text}.`, `It codes the message ${message}.`],
      ask: ask === 'low' ? 'The lower end of the final interval' : ask === 'high' ? 'The upper end of the final interval' : 'The width of the final interval',
      kind: 'number',
      value: Number(answer),
      tolerance: 0.00006,
      answer,
      hint: 'For each symbol: new low = low + width × (start of its slice), new width = width × its probability. The upper end is low + width.',
      working: [...out.rows.map((x) => x.note), out.answer],
    };
  },
  attention(r) {
    const tokens = ['A', 'B', 'C'];
    const row = (n: number) => Array.from({ length: n }, () => int(r, 0, 3));
    const dk = pick(r, [2, 4] as const);
    const q = tokens.map(() => row(dk));
    const k = tokens.map(() => row(dk));
    const v = tokens.map(() => [int(r, 0, 5)]);
    const causal = r() < 0.4;
    const out = solveAttention({ tokens, q, k, v, causal, scaled: true });
    const i = causal ? 1 : int(r, 0, 2);
    const j = int(r, 0, i);
    const ask = pick(r, ['score', 'weight', 'output'] as const);
    const at = out.rows[i]!;
    const value = Number((ask === 'score' ? at.scaledScores[j]! : ask === 'weight' ? at.weights[j]! : at.output[0]!).toFixed(4));
    return {
      prompt: [
        `Self-attention over the tokens A, B, C with d_k = ${dk}${causal ? ' and a causal mask' : ''}.`,
        `The query of ${tokens[i]} is [${q[i]!.join(', ')}].`,
        `Keys: ${tokens.map((t, n) => `${t} [${k[n]!.join(', ')}]`).join(', ')}.`,
        `Values: ${tokens.map((t, n) => `${t} ${v[n]![0]}`).join(', ')}.`,
      ],
      ask: ask === 'score' ? `The score of ${tokens[i]} for ${tokens[j]} after dividing by √d_k` : ask === 'weight' ? `The attention weight ${tokens[i]} gives to ${tokens[j]} (3 decimal places)` : `The output for ${tokens[i]} (3 decimal places)`,
      kind: 'number',
      value,
      tolerance: 0.006,
      answer: String(value),
      hint: 'Score = q·k/√d_k. Weights = softmax of the scores (a masked key gets weight 0). Output = Σ weight × value.',
      working: [at.note],
    };
  },
  epicyclic(r) {
    const sun = pick(r, [20, 24, 30, 36, 40] as const);
    const planet = pick(r, [15, 18, 20, 25, 30] as const);
    const ring = sun + 2 * planet;
    const held = pick(r, ['ring', 'sun', 'arm'] as const);
    const n = pick(r, [300, 500, 600, 900, 1200, 1500] as const);
    const find = held === 'arm' ? 'ring' : held === 'ring' ? 'arm' : pick(r, ['ring', 'arm'] as const);
    const driver = held === 'arm' || held === 'ring' ? 'sun' : find === 'ring' ? 'arm' : 'ring';
    const speeds = { sun: 0, ring: 0, arm: 0, [driver]: n };
    const out = solveEpicyclic({ sun, ring, planets: 1, find, speeds, sunTorque: 0 });
    const ask = pick(r, ['out', 'out', 'planet'] as const);
    const value = Number((ask === 'out' ? out.speeds[find] : out.planetSpeed).toFixed(2));
    return {
      prompt: [
        `An epicyclic train has a sun of ${sun} teeth, planets of ${planet} teeth on an arm, and a ring of ${ring} internal teeth.`,
        `The ${held} is held and the ${driver} turns at ${n} rpm.`,
      ],
      ask: ask === 'out' ? `The speed of the ${find}, in rpm (negative if opposite to the ${driver})` : `The speed of a planet, in rpm, seen from outside (negative if opposite to the ${driver})`,
      kind: 'number',
      value,
      tolerance: Math.max(0.02, Math.abs(value) * 0.004),
      answer: String(value),
      hint: 'T_sun·N_sun + T_ring·N_ring = (T_sun + T_ring)·N_arm. For a planet: N_planet = N_arm − (T_sun/T_planet)(N_sun − N_arm).',
      working: [out.lines[0]!, ...out.table.map(([what, arm, s, p, g]) => `${what}: arm ${arm}, sun ${s}, planet ${p}, ring ${g}`)],
    };
  },
  npv(r) {
    const rate = pick(r, [5, 8, 10, 12, 15] as const);
    const years = int(r, 3, 5);
    const cost = int(r, 4, 12) * 10000;
    const flows = [-cost, ...Array.from({ length: years }, () => Math.round((cost / years) * (0.9 + r() * 0.9) / 1000) * 1000)];
    const p = solveNpv({ rate, projects: [{ name: 'A', flows }] }).projects[0]!;
    const ask = pick(r, p.payback === null ? (['npv', 'roi'] as const) : (['npv', 'npv', 'roi', 'payback'] as const));
    const value = ask === 'npv' ? Math.round(p.npv) : Number((ask === 'roi' ? p.roi : p.payback!).toFixed(2));
    return {
      prompt: [
        `A software project costs ₹${showNpvMoney(cost)} today (year 0).`,
        `It brings in ${flows.slice(1).map((f, i) => `₹${showNpvMoney(f)} in year ${i + 1}`).join(', ')}.`,
        ...(ask === 'npv' ? [`The discount rate is ${rate}% a year.`] : []),
      ],
      ask: ask === 'npv' ? 'The net present value, in rupees' : ask === 'roi' ? 'The return on investment, in percent a year (average yearly profit ÷ cost)' : 'The payback period in years, with money arriving evenly through each year',
      kind: 'number',
      value,
      // Four-figure discount factors are allowed for.
      tolerance: ask === 'npv' ? Math.max(20, cost * 0.0004) : 0.02,
      answer: String(value),
      hint: 'Present value = cash/(1 + r)^year; NPV adds them all, with the cost as a negative. ROI = (net profit/years)/cost. Payback is when the running total reaches 0.',
      working: [...p.years.map((y) => `Year ${y.year}: ${showNpvMoney(y.flow)} × ${y.factor.toFixed(4)} = ${showNpvMoney(y.present)}, running total ${showNpvMoney(y.cumulative)}`), ...p.lines.slice(0, 3)],
    };
  },
  isolation(r) {
    const a = int(r, 2, 9) * 50;
    const b = int(r, 2, 9) * 50;
    const v = int(r, 1, 9) * 10 + 5;
    const w = int(r, 1, 9) * 10 + 500;
    const schedule = pick(r, [
      `r1(A) w2(A,${v}) r1(A) c2 r1(A) c1`,
      `r1(A) w2(A,${v}) r1(A) a2 c1`,
      `r1(B) w2(A,${v}) c2 r1(A) w3(A,${w}) r1(A) c3 c1`,
      `r1(A) w2(A,${v}) c2 w3(A,${w}) r1(A) c3 r1(A) c1`,
      `n1 w2(C,${v}) n1 c2 w3(D,${w}) c3 n1 c1`,
    ]);
    const out = solveIsolation(parseIsolation(`A=${a} B=${b}`, schedule).values!);
    const reads = out.rows.filter((x) => x.seen[0] !== '');
    // Prefer a read on which the levels disagree.
    const split = reads.filter((x) => new Set(x.seen).size > 1);
    const row = pick(r, split);
    const nth = reads.filter((x) => x.op.text === row.op.text).indexOf(row) + 1;
    const level = int(r, 0, 3);
    const name = nth === 1 ? 'first' : nth === 2 ? 'second' : 'third';
    return {
      prompt: [`A table holds A = ${a} and B = ${b}. In this schedule r reads, w writes or inserts a row, n counts the rows, c commits and a aborts:`, schedule, `Every transaction runs at ${ISOLATION_LEVELS[level]!.toLowerCase()}, with serializable taken as a snapshot from the first operation.`],
      ask: `What does the ${name} ${row.op.text} return?`,
      kind: 'number',
      value: Number(row.seen[level]),
      tolerance: 0,
      answer: row.seen[level]!,
      hint: 'Read uncommitted: the newest write of all. Read committed: the newest committed value. Repeatable read: a row keeps its first value, but new rows are counted. Serializable: nothing changes after the first operation.',
      working: [...out.rows.map((x) => `${x.op.text}: ${x.note}`), out.answer],
    };
  },
  dcdc(r) {
    const kind = pick(r, ['buck', 'boost', 'buckboost'] as const);
    const vin = pick(r, [12, 15, 20, 24, 48] as const);
    const duty = pick(r, [25, 30, 40, 50, 60, 75] as const);
    const f = pick(r, [20, 25, 40, 50, 100] as const);
    const load = pick(r, [5, 8, 10, 12, 20] as const);
    const base = { kind, vin, duty, c: 470, f, r: load };
    // Twice the critical inductance or more, so the current is always continuous.
    const l = Math.ceil((solveDcdc({ ...base, l: 1 }).lCrit * pick(r, [2, 3, 4] as const)) / 10) * 10;
    const out = solveDcdc({ ...base, l });
    const ask = pick(r, ['vout', 'swing', 'crit'] as const);
    const value = Number((ask === 'vout' ? out.vout : ask === 'swing' ? out.iMax - out.iMin : out.lCrit).toPrecision(4));
    return {
      prompt: [
        `An ideal ${DCDC_NAMES[kind]} converter runs from ${vin} V with a duty cycle of ${duty}% at ${f} kHz into a ${load} Ω load.`,
        ask === 'crit' ? 'The output capacitor is large.' : `The inductor is ${l} µH, the output capacitor is large, and the inductor current is continuous.`,
      ],
      ask: ask === 'vout' ? 'Output voltage in V, with its sign' : ask === 'swing' ? 'Peak-to-peak ripple of the inductor current, in A' : 'The smallest inductance that keeps the current continuous, in µH',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.006),
      answer: String(value),
      hint:
        ask === 'vout'
          ? 'Buck: D·Vin. Boost: Vin/(1 − D). Buck–boost: −D·Vin/(1 − D).'
          : ask === 'swing'
            ? 'ΔI = V·D/(f·L), where V is the inductor voltage with the switch on: Vin − Vout for a buck, Vin for the other two.'
            : 'At the edge the ripple is twice the average inductor current: L = (1 − D)R/(2f) for a buck, D(1 − D)²R/(2f) for a boost, (1 − D)²R/(2f) for a buck–boost.',
      working: ask === 'crit' ? [out.lines[0]!, `Critical inductance = ${showDcdc(out.lCrit)} µH.`] : out.lines.slice(0, 3),
    };
  },
  tomasulo(r) {
    // A load feeds an arithmetic chain; the last instruction reuses a register, which renaming makes harmless.
    const [a, b, d, e, f] = ['F2', 'F4', 'F6', 'F8', 'F10'] as const;
    const second = pick(r, ['MUL.D', 'DIV.D'] as const);
    const code = [
      `L.D ${a}, 0(R1)`,
      `${second} ${b}, ${a}, ${f}`,
      `${pick(r, ['ADD.D', 'SUB.D'] as const)} ${d}, ${pick(r, [a, b] as const)}, ${f}`,
      `${pick(r, ['ADD.D', 'MUL.D'] as const)} ${e}, ${pick(r, [b, d] as const)}, ${a}`,
      `${pick(r, ['ADD.D', 'SUB.D'] as const)} ${a}, ${pick(r, [d, e, f] as const)}, ${f}`,
    ];
    const lat = [int(r, 1, 3), int(r, 2, 4), int(r, 4, 8), int(r, 10, 16)];
    const out = solveTomasulo(parseTomasulo(code.join('\n'), lat.join(' '), '3 3 3').values!);
    const which = pick(r, [2, 3, 4] as const);
    const value = out.rows[which]!.write;
    return {
      prompt: [
        'Tomasulo’s algorithm runs this code with 3 stations of each kind:',
        ...code.map((x, i) => `${i + 1}. ${x}`),
        `Execution takes ${lat[0]} (load), ${lat[1]} (add, subtract), ${lat[2]} (multiply) and ${lat[3]} (divide) cycles. One instruction issues a cycle from cycle 1, execution starts the cycle after the last operand is broadcast, and one result a cycle is written, oldest first.`,
      ],
      ask: `The cycle in which instruction ${which + 1} writes its result`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Write cycle = start + latency, where start is the later of issue + 1 and the last operand’s write + 1. Add a cycle if an older result takes the bus.',
      working: out.lines.slice(0, 5),
    };
  },
  bdd(r) {
    const names = ['A', 'B', 'C', 'D'];
    for (let i = 3; i > 0; i--) {
      const j = int(r, 0, i);
      [names[i], names[j]] = [names[j]!, names[i]!];
    }
    const [w, x, y, z] = names as [string, string, string, string];
    const text = pick(r, [`${w}${x} + ${y}${z}`, `${w}${x} + ${y}`, `${w}${x}' + ${w}'${y}`, `${w}(${x} + ${y}${z})`, `(${w} ^ ${x})${y}`, `${w}${x} + ${x}${y} + ${y}${w}`, `${w} ^ ${x} ^ ${y}`, `(${w} + ${x})(${y} + ${z})`] as const);
    const out = solveBdd(parseBdd(text, '').values!);
    const { order } = out.input;
    const bits = order.map(() => String(int(r, 0, 1))).join('');
    const walk = walkBdd(out, bits);
    const ask = pick(r, ['size', 'size', 'tests'] as const);
    const value = ask === 'size' ? out.nodes.length : walk.path.length - 1;
    const name = (id: number) => (id < 2 ? `box ${id}` : `n${id - 1}`);
    return {
      prompt: [`F = ${text}`, `F is drawn as a reduced ordered binary decision diagram with the variable order ${order.join(', ')}.`],
      ask: ask === 'size' ? 'How many decision nodes does it have? Do not count the 0 and 1 boxes.' : `How many variables are tested on the path for ${order.map((v, i) => `${v} = ${bits[i]}`).join(', ')}?`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Put the first variable at 0 and at 1 and simplify what is left; repeat with the next variable. Equal remainders share one node, and a variable that changes nothing is skipped.',
      working: [...out.nodes.map((n) => `${name(n.id)} tests ${order[n.level]}: 0 → ${name(n.low)}, 1 → ${name(n.high)}`), out.answer],
    };
  },
  fileperm(r) {
    const mode = pick(r, ['644', '664', '640', '755', '775', '600', '744'] as const);
    const command = [`u${pick(r, ['+x', '-w', '=rw', '=rwx', '+wx'] as const)}`, `g${pick(r, ['-w', '+w', '=r', '=rx', '+x'] as const)}`, `o${pick(r, ['=', '-r', '+x', '=r', '-rx'] as const)}`].slice(0, int(r, 2, 3)).join(',');
    const umask = pick(r, ['022', '027', '077', '002', '033', '026'] as const);
    const directory = r() < 0.5;
    const out = solveFilePerm(parseFilePerm(mode, directory, command, umask).values!);
    const ask = pick(r, ['chmod', 'chmod', 'umask'] as const);
    const result = ask === 'chmod' ? out.after : directory ? out.newDirectory : out.newFile;
    const answer = filePermOctal(result);
    return {
      prompt: ask === 'chmod' ? [`A file has the mode ${mode} (${filePermText(out.input.mode)}). The owner runs: chmod ${command}`] : [`The umask of a process is ${umask}. It creates a ${directory ? 'directory with mkdir, asking for mode 777' : 'file, asking for mode 666'}.`],
      ask: ask === 'chmod' ? 'The new mode, in octal' : 'The mode it gets, in octal',
      kind: 'number',
      value: Number(answer),
      tolerance: 0,
      answer,
      hint: ask === 'chmod' ? 'r = 4, w = 2, x = 1. + turns bits on, − turns them off, and = sets exactly the letters given.' : 'Clear every bit that is 1 in the umask, digit by digit. Do not subtract.',
      working: ask === 'chmod' ? out.steps.map((s) => `${s.clause} ${s.note} → ${filePermOctal(s.mode)}`) : [out.lines.at(-1)!],
    };
  },
  permcycle(r) {
    const shuffled = (n: number) => {
      const p = Array.from({ length: n }, (_, i) => i + 1);
      for (let i = n - 1; i > 0; i--) {
        const j = int(r, 0, i);
        [p[i], p[j]] = [p[j]!, p[i]!];
      }
      return p;
    };
    const n = int(r, 5, 8);
    let sigma = shuffled(n);
    if (sigma.every((x, i) => x === i + 1)) sigma = [...sigma.slice(1), 1];
    const tau = shuffled(n);
    const power = int(r, 7, 60);
    const out = solvePermCycle({ sigma, tau, power });
    const ask = pick(r, ['order', 'swaps', 'power', 'product'] as const);
    const i = int(r, 1, n);
    const value = ask === 'order' ? out.order : ask === 'swaps' ? n - out.cycles.length : ask === 'power' ? out.powered[i - 1]! : out.sigmaTau![i - 1]!;
    return {
      prompt: [`σ sends 1, 2, …, ${n} to ${sigma.join(', ')} in that order.`, ...(ask === 'product' ? [`τ sends 1, 2, …, ${n} to ${tau.join(', ')} in that order. The product στ applies τ first.`] : [])],
      ask: ask === 'order' ? 'The order of σ' : ask === 'swaps' ? 'The smallest number of swaps (transpositions) whose product is σ' : ask === 'power' ? `Where does σ applied ${power} times send ${i}?` : `Where does στ send ${i}?`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint:
        ask === 'order'
          ? 'Write σ as disjoint cycles; the order is the lcm of their lengths.'
          : ask === 'swaps'
            ? 'A cycle of length k needs k − 1 swaps, so it is n minus the number of cycles, fixed points included.'
            : ask === 'power'
              ? 'Move along the cycle that holds the number, by the power’s remainder on division by the cycle’s length.'
              : 'Find where τ sends the number, then where σ sends that.',
      working: ask === 'product' ? [`τ sends ${i} to ${tau[i - 1]}, and σ sends ${tau[i - 1]} to ${value}.`] : [`σ = ${permCycleText(sigma)}.`, ask === 'order' ? out.lines[1]! : ask === 'swaps' ? out.lines[2]! : out.lines[5]!],
    };
  },
  anova2(r) {
    const R = int(r, 3, 4);
    const C = 3;
    const rowShift = Array.from({ length: R }, () => int(r, 0, 9));
    const colShift = Array.from({ length: C }, () => int(r, 0, 6));
    const data = rowShift.map((a) => colShift.map((b) => 10 + a + b + int(r, -2, 2)));
    // An extra unit in one corner keeps the table from being perfectly additive.
    const additive = data.every((row) => row.every((x, j) => x - row[0]! === data[0]![j]! - data[0]![0]!));
    if (additive) data[0]![0]! += 1;
    const out = solveAnova2({ data, alpha: 0.05 });
    const ask = pick(r, ['rows', 'cols', 'ssc', 'sse'] as const);
    const raw = ask === 'rows' ? out.rows.f : ask === 'cols' ? out.columns.f : ask === 'ssc' ? out.columns.ss : out.sse;
    const value = Number(raw.toPrecision(4));
    return {
      prompt: [`A randomised block design has ${R} blocks (rows) and ${C} treatments (columns), with one value in each cell:`, ...data.map((row, i) => `Block ${i + 1}: ${row.join(', ')}`)],
      ask: ask === 'rows' ? 'F for the blocks (rows)' : ask === 'cols' ? 'F for the treatments (columns)' : ask === 'ssc' ? 'The sum of squares for the treatments (columns)' : 'The error sum of squares',
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.006),
      answer: String(value),
      hint: 'With G the grand total and N the number of values: total SS = Σx² − G²/N, columns SS = Σ(column total)²/r − G²/N, rows SS = Σ(row total)²/c − G²/N. The error is what is left, with (r − 1)(c − 1) degrees of freedom.',
      working: [...out.lines.slice(0, 4), ...(ask === 'rows' || ask === 'cols' ? [`F = ${showAnova2(ask === 'rows' ? out.rows.ms : out.columns.ms)}/${showAnova2(out.mse)} = ${showAnova2(raw)}.`] : [])],
    };
  },
  compand(r) {
    const law = pick(r, ['mu', 'a'] as const);
    const k = law === 'mu' ? pick(r, [100, 255] as const) : 87.6;
    const peak = pick(r, [1, 2, 4, 5, 10] as const);
    const x = pick(r, [0.02, 0.04, 0.05, 0.1, 0.2, 0.25, 0.4, 0.5] as const);
    const sample = Number((x * peak).toPrecision(6));
    const out = solveCompand({ law, k, bits: 8, peak, sample });
    const ask = pick(r, ['compress', 'compress', 'expand', 'gain'] as const);
    const y = pick(r, [0.3, 0.4, 0.5, 0.6, 0.7, 0.8] as const);
    const value = Number((ask === 'compress' ? out.y : ask === 'expand' ? compandExpand(law, k, y) * peak : out.gain).toPrecision(4));
    const name = law === 'mu' ? `μ-law compressor with μ = ${k}` : `A-law compressor with A = ${k}`;
    return {
      prompt: [`A ${name} works on samples with a peak of ${peak} V. Its output runs from −1 to 1.`],
      ask: ask === 'compress' ? `Its output for a sample of ${sample} V` : ask === 'expand' ? `The sample, in V, whose compressed value is ${y}` : 'The gain in signal-to-noise ratio for very small signals, in dB',
      kind: 'number',
      value,
      tolerance: Math.abs(value) * 0.006,
      answer: String(value),
      hint:
        ask === 'gain'
          ? 'It is 20 log₁₀ of the slope of the curve at 0: μ/ln(1 + μ) or A/(1 + ln A).'
          : law === 'mu'
            ? 'With x = sample/peak: y = ln(1 + μx)/ln(1 + μ), so x = ((1 + μ)^y − 1)/μ.'
            : 'With x = sample/peak: y = Ax/(1 + ln A) while x < 1/A, and (1 + ln Ax)/(1 + ln A) above.',
      working:
        ask === 'compress'
          ? [out.lines[0]!]
          : ask === 'gain'
            ? [out.lines[5]!]
            : [law === 'mu' ? `x = ((1 + ${k})^${y} − 1)/${k} = ${showCompand(compandExpand(law, k, y))}` : `1 + ln A = ${showCompand(1 + Math.log(k))}, and x = e^(${y} × ${showCompand(1 + Math.log(k))} − 1)/A = ${showCompand(compandExpand(law, k, y))}`, `Sample = x × ${peak} V = ${value} V.`],
    };
  },
  backpatch(r) {
    const rel = (a: string, b: string) => `${a} ${pick(r, ['<', '>', '==', '!='] as const)} ${b}`;
    const [p, q] = [rel('a', 'b'), rel('c', 'd')];
    const cond = pick(r, [`${p} && ${q}`, `${p} || ${q}`, `!(${p}) && ${q}`, `${p} || !(${q})`, p] as const);
    const extra = pick(r, ['', 'y = y + 1; '] as const);
    const source = pick(r, [`if (${cond}) { ${extra}x = 1; } else x = 2; z = x;`, `while (${cond}) { ${extra}a = a + 1; } z = a;`, `if (${cond}) { ${extra}x = 1; } z = x;`] as const);
    const out = solveBackpatch(parseBackpatch(source).values!);
    const jumps = out.code.flatMap((x, i) => (x.jump ? [i] : []));
    const at = pick(r, jumps);
    const value = out.code[at]!.target!;
    return {
      prompt: [
        'A one-pass compiler with backpatching translates this, numbering instructions from 100:',
        source,
        'Each comparison gives “if … goto” followed by “goto”. The jump that ends a then part comes just before the else part, and a loop body ends with a jump back to the test.',
        `Instruction ${100 + at} is “${out.code[at]!.text} _”.`,
      ],
      ask: `Which number is filled in as the target of instruction ${100 + at}?`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Write the code first with empty targets. With && a true left side goes to the right side; with || a false left side does. ! swaps true and false.',
      working: out.code.map((x, i) => `${100 + i}: ${bpInstrText(x)}`),
    };
  },
  spline(r) {
    const h = pick(r, [1, 1, 2] as const);
    const four = r() < 0.5;
    const points = Array.from({ length: four ? 4 : 3 }, (_, i) => ({ x: i * h, y: int(r, -4, 9) }));
    // Three points on a line would make every second derivative 0.
    if (points[0]!.y + points[2]!.y === 2 * points[1]!.y) points[1]!.y += 1;
    const at = pick(r, [0.5, 1.5] as const) * h;
    const out = solveSpline({ points, ends: 'natural', slopes: [0, 0], at });
    const ask = pick(r, ['m', 'value'] as const);
    const value = Number((ask === 'm' ? out.m[1]! : out.value).toPrecision(5));
    return {
      prompt: [`A natural cubic spline passes through ${points.map((p) => `(${p.x}, ${showSpline(p.y)})`).join(', ')}.`],
      ask: ask === 'm' ? `Its second derivative M₁ at x = ${h}` : `Its value at x = ${at}`,
      kind: 'number',
      value,
      tolerance: Math.max(0.01, Math.abs(value) * 0.006),
      answer: String(value),
      hint: 'Natural ends mean the first and last M are 0. At each inside point: h·M(before) + 4h·M + h·M(after) = 6 × (slope after − slope before), using the straight-line slopes between points.',
      working: [...out.equations.map((e) => `${e.text}.`), out.lines[0]!, ...(ask === 'value' ? [`Piece ${out.piece + 1}: S = ${splinePieceText(out.pieces[out.piece]!)} with t = ${at - out.pieces[out.piece]!.x0}, so S(${at}) = ${showSpline(out.value)}.`] : [])],
    };
  },
  maxflow(r) {
    const cap = () => int(r, 2, 15);
    const edges = [['S', 'A'], ['S', 'B'], ['A', 'C'], ['B', 'D'], ['A', 'D'], ['B', 'C'], ['C', 'T'], ['D', 'T']].map(([from, to]) => ({ from: from!, to: to!, capacity: cap() }));
    // Leave out one of the two crossing pipes about half the time.
    if (r() < 0.5) edges.splice(pick(r, [4, 5] as const), 1);
    const out = solveMaxFlow({ nodes: ['S', 'A', 'B', 'C', 'D', 'T'], edges, source: 'S', sink: 'T' });
    const cut = r() < 0.4;
    return {
      prompt: ['A flow network has these pipes and capacities:', edges.map((e) => `${e.from} → ${e.to} (${e.capacity})`).join(', ') + '.'],
      ask: cut ? 'The capacity of the minimum cut between S and T' : 'The maximum flow from S to T',
      kind: 'number',
      value: out.value,
      tolerance: 0,
      answer: String(out.value),
      hint: 'Send flow along any path with room, by the least room on it, until no path is left. The answer also equals the smallest capacity that separates S from T.',
      working: [...out.steps.slice(1, -1).map((x) => x.note), out.lines[2]!],
    };
  },
  cdma(r) {
    const n = pick(r, [4, 4, 8] as const);
    const rows = walshCodes(n);
    const names = ['A', 'B', 'C', 'D'].slice(0, int(r, 3, 4));
    const used = new Set<number>();
    while (used.size < names.length) used.add(int(r, 0, n - 1));
    const codes = [...used];
    const stations = names.map((name, i) => ({ name, code: rows[codes[i]!]!, bits: [pick(r, [1, 0, 1, 0, null] as const) as CdmaBit] }));
    const out = solveCdma(stations);
    const slot = out.slots[0]!;
    const who = int(r, 0, names.length - 1);
    const d = slot.decoded[who]!;
    const chip = int(r, 0, n - 1);
    const decode = r() < 0.6;
    return {
      prompt: decode
        ? [`A CDMA receiver picks up S = ${cdmaChipsText(slot.signal)}.`, `Station ${d.station} uses the chip code ${cdmaChipsText(stations[who]!.code)}.`]
        : ['CDMA stations send at the same time. A 1 is sent as the chip code, a 0 as its negative.', ...stations.map((s) => `${s.name}: code ${cdmaChipsText(s.code)}, ${s.bits[0] === null ? 'silent' : `sends ${cdmaBitText(s.bits[0]!)}`}`)],
      ask: decode ? `The inner product of S with the code of ${d.station}, divided by the number of chips` : `The value of the added-up signal in chip ${chip + 1}`,
      kind: 'number',
      value: decode ? d.value : slot.signal[chip]!,
      tolerance: 0,
      answer: String(decode ? d.value : slot.signal[chip]!),
      hint: decode ? 'Multiply S by the code chip by chip, add the products and divide by the number of chips. The result is +1, −1 or 0.' : 'Write what each station sends in that chip: its code chip for a 1, the opposite sign for a 0, and 0 when silent. Then add.',
      working: decode
        ? [`Sum of products = ${showCdma(d.sum)}; ÷ ${n} = ${showCdma(d.value)}, so ${d.station} ${d.heard === null ? 'was silent' : `sent ${d.heard}`}.`]
        : [`Chip ${chip + 1}: ${stations.map((s, i) => `${s.name} ${showCdma(slot.sent[i]![chip]!)}`).join(', ')}. The sum is ${showCdma(slot.signal[chip]!)}.`],
    };
  },
  accsamp(r) {
    const n = pick(r, [10, 20, 30, 50] as const);
    const c = int(r, 0, 2);
    const p = pick(r, [0.01, 0.02, 0.04, 0.05, 0.08, 0.1] as const);
    const lot = pick(r, [500, 1000, 2000, 5000] as const);
    const at = accSampPoint({ lot, n, c }, p);
    const ask = pick(r, ['pa', 'pa', 'aoq', 'ati'] as const);
    const value = Number((ask === 'pa' ? at.pa : ask === 'aoq' ? at.aoq * 100 : at.ati).toPrecision(5));
    const terms = Array.from({ length: c + 1 }, (_, k) => (k ? accSampPoint({ lot, n, c: k }, p).pa - accSampPoint({ lot, n, c: k - 1 }, p).pa : accSampPoint({ lot, n, c: 0 }, p).pa));
    return {
      prompt: [`Lots of ${lot} items are ${showAccSamp(p * 100)}% defective. A sample of ${n} is tested, and the lot is accepted if it has ${c ? `at most ${c} defective${c > 1 ? 's' : ''}` : 'no defectives'}.`, ...(ask === 'pa' ? [] : ['Rejected lots are inspected completely and every defective found is replaced.'])],
      ask: ask === 'pa' ? 'The probability that a lot is accepted (binomial model)' : ask === 'aoq' ? 'The average outgoing quality, in % defective' : 'The average number of items inspected per lot',
      kind: 'number',
      value,
      tolerance: ask === 'pa' ? 0.003 : Math.abs(value) * 0.01,
      answer: showAccSamp(value),
      hint: ask === 'pa' ? 'Add C(n, k)·pᵏ·(1 − p)ⁿ⁻ᵏ for k = 0 up to the acceptance number.' : ask === 'aoq' ? 'First find Pa from the binomial distribution. Then AOQ = Pa·p·(N − n)/N.' : 'First find Pa from the binomial distribution. Then ATI = n + (1 − Pa)(N − n).',
      working: [
        `Pa = ${terms.map(showAccSamp).join(' + ')}${c ? ` = ${showAccSamp(at.pa)}` : ` (which is ${showAccSamp(1 - p)} to the power ${n})`}.`,
        ...(ask === 'aoq' ? [`AOQ = ${showAccSamp(at.pa)} × ${showAccSamp(p * 100)}% × ${lot - n}/${lot} = ${showAccSamp(value)}%.`] : ask === 'ati' ? [`ATI = ${n} + (1 − ${showAccSamp(at.pa)}) × ${lot - n} = ${showAccSamp(value)}.`] : []),
      ],
    };
  },
  combust(r) {
    const excess = pick(r, [0, 10, 20, 25, 40, 50] as const);
    const coal = r() < 0.4;
    const formula = pick(r, ['CH4', 'C2H6', 'C3H8', 'C4H10', 'C8H18', 'C2H5OH', 'CH3OH'] as const);
    const m = { c: int(r, 70, 86), h: int(r, 3, 6), o: int(r, 2, 6), s: int(r, 0, 1) };
    const out = solveCombust(parseCombust({ mode: coal ? 'mass' : 'formula', formula, c: String(m.c), h: String(m.h), o: String(m.o), s: String(m.s), n: '0', excess: String(excess) }).values!);
    const co2 = r() < 0.35;
    const value = Number((co2 ? out.products[0]!.dry * 100 : out.actualAir).toPrecision(5));
    return {
      prompt: [
        coal ? `A coal contains ${m.c}% carbon, ${m.h}% hydrogen, ${m.o}% oxygen${m.s ? ` and ${m.s}% sulphur` : ''} by mass; the rest is ash.` : `The fuel is ${out.input.name}.`,
        `It burns completely with ${excess ? `${excess}% excess air` : 'exactly the theoretical air'}. Air is 21% oxygen by volume.`,
      ],
      ask: co2 ? 'CO₂ in the dry flue gas, in % by volume' : 'Air supplied, in kg per kg of fuel',
      kind: 'number',
      value,
      // Courses use 23%, 23.2% or 23.3% oxygen by mass, which moves the answer by about 1%.
      tolerance: Math.abs(value) * 0.015,
      answer: showCombust(value),
      hint: co2 ? 'Find the kmol of CO₂, SO₂, leftover O₂ and N₂ (79/21 of the O₂ supplied). Leave the water vapour out of the total.' : 'Oxygen needed per kg of fuel = (8/3)C + 8H + S − O. Divide by 0.233 for air, then multiply by 1 + excess.',
      working: [...(out.equation ? [`${out.equation}.`] : []), ...(co2 ? [out.lines[3]!] : out.lines.slice(0, 3))],
    };
  },
  symcomp(r) {
    const k = pick(r, ['V', 'I'] as const);
    const size = () => (k === 'V' ? 10 * int(r, 10, 24) : int(r, 4, 20));
    const phases = [
      { size: size(), angle: 0 },
      { size: size(), angle: pick(r, [-90, -100, -120, -120, -150] as const) },
      { size: size(), angle: pick(r, [90, 110, 120, 120, 150] as const) },
    ];
    // Equal sizes at ±120° are balanced, which leaves nothing to find.
    if (phases[0]!.size === phases[1]!.size) phases[1]!.size += k === 'V' ? 20 : 2;
    const out = solveSymComp({ kind: k, phases });
    const which = pick(r, [0, 1, 2] as const);
    const set = out.sets[which]!;
    const value = Number(symSize(set.phasors[0]!).toPrecision(5));
    const unit = k === 'V' ? 'V' : 'A';
    const turns = [[0, 0, 0], [0, 120, -120], [0, -120, 120]][which]!;
    return {
      prompt: [`${phases.map((p, i) => `${k}${'abc'[i]} = ${showSymPhasor({ re: p.size * Math.cos((p.angle * Math.PI) / 180), im: p.size * Math.sin((p.angle * Math.PI) / 180) })} ${unit}`).join(', ')}.`],
      ask: `The size of the ${set.name.toLowerCase()}-sequence component, in ${unit}`,
      kind: 'number',
      value,
      tolerance: Math.max(0.03, value * 0.01),
      answer: showSymNumber(value),
      hint: which === 0 ? 'Add the three phasors and divide by 3.' : which === 1 ? 'Turn b by +120° and c by −120°, add all three phasors, and divide by 3.' : 'Turn b by −120° and c by +120°, add all three phasors, and divide by 3.',
      working: [
        ...(which === 0 ? [] : [`After turning: b at ${showSymNumber(phases[1]!.angle + turns[1]!)}°, c at ${showSymNumber(phases[2]!.angle + turns[2]!)}°.`]),
        out.lines[which]!,
      ],
    };
  },
  racecond(r) {
    const n = pick(r, [2, 2, 3] as const);
    const start = int(r, 2, 20);
    const ops = Array.from({ length: n }, (): RaceOp => ({ op: pick(r, ['+', '+', '-', '*'] as const), k: int(r, 2, 6) }));
    const text = ops.map((o, i) => `T${i + 1} runs ${raceOpText(o)}`).join(', ');
    const ask = pick(r, ['final', 'final', 'max', 'min', 'count'] as const);
    if (ask !== 'final') {
      const values = [...raceOutcomes(start, ops).keys()].sort((a, b) => a - b);
      const value = ask === 'max' ? values.at(-1)! : ask === 'min' ? values[0]! : values.length;
      return {
        prompt: [`A shared variable x starts at ${start}. With no lock, ${text}. Each statement is a load, a calculation and a store, and the steps can interleave in any order.`],
        ask: ask === 'max' ? 'The largest final value of x' : ask === 'min' ? 'The smallest final value of x' : 'How many different final values x can have',
        kind: 'number',
        value,
        tolerance: 0,
        answer: showRace(value),
        hint: 'The last store decides x. Before it, that thread may have loaded the starting value or a value left by any of the other threads.',
        working: [`One thread at a time gives ${[...raceSerial(start, ops)].sort((a, b) => a - b).map(showRace).join(', ')}.`, `With lost updates counted too, x can end as ${values.map(showRace).join(', ')}.`],
      };
    }
    const left = ops.map(() => 3);
    const schedule: number[] = [];
    while (left.some(Boolean)) {
      const i = pick(r, left.flatMap((v, j) => (v ? [j] : [])));
      left[i]!--;
      schedule.push(i);
    }
    const out = solveRace({ start, ops, schedule, lock: false });
    return {
      prompt: [`A shared variable x starts at ${start}. With no lock, ${text}. Each statement is three steps: load x into a register, calculate, store the register in x.`, `The steps run in this order: ${schedule.map((i) => `T${i + 1}`).join(' ')}.`],
      ask: 'The final value of x',
      kind: 'number',
      value: out.final,
      tolerance: 0,
      answer: showRace(out.final),
      hint: 'A thread’s first turn is its load, its second the calculation, its third the store. Write down each register as you go.',
      working: out.rows.filter((q) => q.action !== 'compute').map((q) => `Step ${q.step}: ${q.note}`),
    };
  },
  svd(r) {
    const wide = r() < 0.25;
    let a: number[][];
    do a = Array.from({ length: 2 }, () => Array.from({ length: wide ? 3 : 2 }, () => int(r, -4, 5)));
    while (a.flat().filter((v) => v === 0).length > 2);
    const out = solveSvd(a);
    const ask = pick(r, out.rank === 1 ? (['s1', 'l1'] as const) : (['s1', 's2', 'l1', 'cond', 'energy'] as const));
    const value = Number({ s1: out.sigma[0], s2: out.sigma[1], l1: out.lambda[0], cond: out.condition ?? 0, energy: out.energy * 100 }[ask].toPrecision(5));
    return {
      prompt: [`A = [${a.map((row) => row.map(showSvd).join(' ')).join('; ')}], with rows separated by semicolons.`],
      ask: { s1: 'The larger singular value σ₁', s2: 'The smaller singular value σ₂', l1: `The larger eigenvalue of ${out.gramName}`, cond: 'The condition number σ₁/σ₂', energy: 'The share of the sum of squares kept by the best rank-1 matrix, in %' }[ask],
      kind: 'number',
      value,
      tolerance: Math.max(0.01, value * 0.005),
      answer: showSvd(value),
      hint: `Work out ${out.gramName}, find its eigenvalues from the trace and the determinant, then take square roots${ask === 'l1' ? ' only if singular values are asked for' : ''}.`,
      working: [...out.lines.slice(0, 3), ...(ask === 'cond' ? [`σ₁/σ₂ = ${showSvd(value)}.`] : ask === 'energy' ? [`λ₁/(λ₁ + λ₂) = ${showSvd(out.lambda[0])}/${showSvd(out.trace)} = ${showSvd(value)}%.`] : [])],
    };
  },
  winfn(r) {
    const partition = r() < 0.6;
    const names = ['Asha', 'Bilal', 'Chitra', 'Dev', 'Esha', 'Farhan', 'Gita'];
    // Few different marks, so that ties are common.
    const marks = Array.from({ length: 4 }, (_, i) => 60 + 8 * i + int(r, 0, 5));
    const rows = names.map((name, i) => ({ name, group: i < 4 ? 'CSE' : 'ECE', value: pick(r, marks) }));
    const ask = pick(r, ['rank', 'dense', 'running', 'top'] as const);
    const top = pick(r, [1, 2, 3] as const);
    const fn = pick(r, ['RANK', 'DENSE_RANK'] as const);
    const out = solveWinFn({ rows, partition, desc: true, frame: 'range', top });
    // Prefer a row that has a tie at or before it, where the functions differ.
    const good = out.rows.filter((q) => q.rowNumber !== q.dense || q.frameTo > q.at);
    const row = pick(r, good.length ? good : out.rows);
    const over = `(${partition ? 'PARTITION BY dept ' : ''}ORDER BY marks DESC)`;
    const value = ask === 'rank' ? row.rank : ask === 'dense' ? row.dense : ask === 'running' ? row.running : out.kept[fn === 'RANK' ? 'rank' : 'dense'].length;
    return {
      prompt: ['Table student(name, dept, marks):', ...rows.map((q) => `${q.name}, ${q.group}, ${q.value}`)],
      ask:
        ask === 'top'
          ? `How many rows have ${fn}() OVER ${over} ≤ ${top}`
          : `The value of ${ask === 'rank' ? 'RANK()' : ask === 'dense' ? 'DENSE_RANK()' : 'SUM(marks)'} OVER ${over} for ${row.name}`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: ask === 'running' ? 'With ORDER BY and no frame, the sum runs from the start of the window to the current row and also takes in every row tied with it.' : 'RANK is 1 plus the number of rows ahead. DENSE_RANK is 1 plus the number of different values ahead.',
      working: [`Window order: ${out.rows.map((q) => `${q.name} ${q.value}${partition ? ` (${q.group})` : ''}`).join(', ')}.`, ...(ask === 'top' ? [`${fn}: ${out.rows.map((q) => `${q.name} ${fn === 'RANK' ? q.rank : q.dense}`).join(', ')}.`] : [row.note])],
    };
  },
  pkgmetrics(r) {
    const names = ['UI', 'Orders', 'Store', 'Core', 'Reports'];
    // Later packages are used by earlier ones, so there is never a circle.
    const input = names.map((name, i) => {
      const classes = pick(r, [4, 5, 8, 10, 20] as const);
      return { name, classes, abstract: int(r, 0, classes), uses: names.slice(i + 1).filter(() => r() < 0.55) };
    });
    if (!input[0]!.uses.length) input[0]!.uses.push('Orders');
    const out = solvePkgMetrics(input);
    const p = pick(r, out.packages.filter((q) => q.i !== null));
    const ask = pick(r, ['i', 'd', 'd', 'ca'] as const);
    const value = Number((ask === 'i' ? p.i! : ask === 'd' ? p.d! : p.ca).toFixed(4));
    return {
      prompt: ['Each line gives a package, its abstract classes out of all its classes, and the packages it uses.', ...input.map((q) => `${q.name}: ${q.abstract} of ${q.classes}, uses ${q.uses.join(', ') || 'nothing'}`)],
      ask: ask === 'i' ? `The instability I of ${p.name}` : ask === 'd' ? `The distance D of ${p.name} from the main sequence` : `The afferent coupling Ca of ${p.name}, counted in packages`,
      kind: 'number',
      value,
      tolerance: ask === 'ca' ? 0 : 0.006,
      answer: showPkg(value),
      hint: ask === 'ca' ? 'Afferent means arriving: count the lines that list this package after "uses".' : `I = Ce/(Ca + Ce), where Ce counts the packages it uses and Ca the packages that use it.${ask === 'd' ? ' Then D = |A + I − 1|, with A the abstract share of its classes.' : ''}`,
      working: [`Used by: ${p.usedBy.join(', ') || 'none'} (Ca = ${p.ca}). Uses: ${p.uses.join(', ') || 'none'} (Ce = ${p.ce}).`, ...(ask === 'ca' ? [] : [`I = ${p.ce}/${p.ca + p.ce} = ${showPkg(p.i)}.`]), ...(ask === 'd' ? [`A = ${p.abstract}/${p.classes} = ${showPkg(p.a)}, so D = |${showPkg(p.a)} + ${showPkg(p.i)} − 1| = ${showPkg(p.d)}.`] : [])],
    };
  },
  rvencode(r) {
    const x = () => int(r, 1, 31);
    const kind = pick(r, ['R', 'I', 'L', 'S', 'B'] as const);
    const asm = {
      R: `${pick(r, ['add', 'sub', 'and', 'or', 'xor'] as const)} x${x()}, x${x()}, x${x()}`,
      I: `${pick(r, ['addi', 'andi', 'ori'] as const)} x${x()}, x${x()}, ${int(r, -64, 200)}`,
      L: `lw x${x()}, ${4 * int(r, -10, 60)}(x${x()})`,
      S: `sw x${x()}, ${4 * int(r, -10, 60)}(x${x()})`,
      B: `${pick(r, ['beq', 'bne', 'blt'] as const)} x${x()}, x${x()}, ${4 * int(r, -30, 60)}`,
    }[kind];
    const out = solveRv(asm).values!;
    const table = 'Opcodes: R-type 0110011, arithmetic with a number 0010011, lw 0000011, sw 0100011, branches 1100011. funct3: add, sub, addi, beq 000; bne 001; lw, sw 010; xor, blt 100; or, ori 110; and, andi 111. funct7 is 0000000, or 0100000 for sub.';
    const steps = out.fields.map((f) => `${f.name} = ${f.bits} (${f.meaning})`);
    if (out.imm !== null && r() < 0.45) {
      return {
        prompt: [`${out.hex} is a RISC-V ${out.format}-type instruction (${out.asm.split(' ')[0]}).`],
        ask: out.format === 'B' ? 'Its branch offset in bytes, as a signed decimal number' : 'Its immediate, as a signed decimal number',
        kind: 'number',
        value: out.imm,
        tolerance: 0,
        answer: String(out.imm).replace('-', '−'),
        hint: { I: 'The immediate is the top 12 bits, in two’s complement.', S: 'Join bits 31–25 and bits 11–7, then read the 12 bits in two’s complement.', B: 'Offset bits: 12 is bit 31, 11 is bit 7, 10–5 are bits 30–25, 4–1 are bits 11–8, and bit 0 is 0.' }[out.format as 'I' | 'S' | 'B'],
        working: [`In binary: ${out.bin.match(/.{4}/g)!.join(' ')}.`, ...steps.filter((q) => q.startsWith('imm')), out.immNote],
      };
    }
    return {
      prompt: [`Encode the RISC-V instruction ${out.asm}.`, table],
      ask: 'The 32-bit word as 8 hexadecimal digits, without 0x',
      kind: 'text',
      answer: out.hex.slice(2),
      hint: 'Write the fields for its format from bit 31 down to bit 0, then turn each group of 4 bits into one hexadecimal digit.',
      working: [...steps, `Together: ${out.bin.match(/.{4}/g)!.join(' ')} = ${out.hex}.`],
    };
  },
  cmosgate(r) {
    const g = solveCmos(parseCmos(pick(r, ['AB + C', 'AB + CD', '(A + B)C', '(A + B)(C + D)', '(A + B)C + D', 'A(B + C + D)', 'ABC + D', '(AB + C)D', 'AB + CD + E', 'A(B + CD)', '(A + B + C)D', 'AB + C + D'] as const)).values!);
    const row = int(r, 0, g.table.length - 1);
    const bits = row.toString(2).padStart(g.inputs.length, '0');
    const high = (v: string) => bits[g.inputs.indexOf(v)] === '1';
    const on = cmosLiterals(g.down).filter(high).length;
    const ask = pick(r, ['count', 'pstack', 'pstack', 'nstack', 'out', 'pon'] as const);
    const value = { count: g.transistors, pstack: g.upDepth, nstack: g.downDepth, out: g.table[row]!, pon: g.literals - on }[ask];
    const given = g.inputs.map((v) => `${v} = ${high(v) ? 1 : 0}`).join(', ');
    return {
      prompt: [`A single static CMOS gate gives F = (${g.expr})′. Its pull-down network follows the expression as written, and its pull-up network is the dual.`, ...(ask === 'out' || ask === 'pon' ? [`The inputs are ${given}.`] : [])],
      ask: { count: 'The total number of transistors', pstack: 'The most pMOS transistors in series between VDD and F', nstack: 'The most nMOS transistors in series between F and ground', out: 'The output F (0 or 1)', pon: 'How many pMOS transistors are on' }[ask],
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: { count: 'Each letter in the expression needs one nMOS and one pMOS.', pstack: 'In the pull-up network, OR becomes series and AND becomes parallel.', nstack: 'In the pull-down network, AND is series and OR is parallel.', out: 'If the pull-down network conducts, F is 0. Otherwise it is 1.', pon: 'A pMOS transistor is on when its input is 0. Each letter in the expression has one.' }[ask],
      working: ask === 'out' ? [`${g.expr} is ${value ? 0 : 1} for these inputs, so the pull-down network ${value ? 'is open and the pull-up network conducts' : 'conducts'}: F = ${value}.`] : ask === 'pon' ? [`The expression has ${g.literals} letters, and ${on} of them ${on === 1 ? 'is' : 'are'} 1, so ${g.literals} − ${on} = ${value} pMOS transistors are on.`] : ask === 'count' ? [`${g.literals} letters × 2 = ${value}.`] : [ask === 'pstack' ? g.lines[1]! : g.lines[0]!, g.lines[2]!],
    };
  },
  nim(r) {
    const takes = pick(r, [null, null, [1, 2, 3], [1, 3, 4], [1, 2, 4]] as const);
    let heaps: number[];
    let out: ReturnType<typeof solveNim>;
    do {
      heaps = Array.from({ length: takes ? 2 : 3 }, () => int(r, 2, 13));
      out = solveNim({ heaps, takes: takes ? [...takes] : null });
    } while (!out.xor);
    const single = out.winning.length === 1;
    const ask = pick(r, single && !takes ? (['xor', 'left', 'left'] as const) : takes ? (['xor', 'grundy', 'moves'] as const) : (['xor', 'moves'] as const));
    const h = Math.max(...heaps);
    const m = out.winning[0]!;
    const value = { xor: out.xor, left: heaps[m.heap]! - m.take, grundy: out.grundy[h]!, moves: out.winning.length }[ask];
    return {
      prompt: [`Two players take turns. A turn takes ${takes ? takes.join(', ').replace(/, (\d+)$/, ' or $1') : 'any number of'} counters from one heap, and whoever makes the last move wins. The heaps hold ${heaps.join(', ')}.`],
      ask: { xor: 'The XOR of the heaps’ Grundy numbers', left: 'The first player has one winning move. How many counters does it leave in the heap it takes from', grundy: `The Grundy number of the heap of ${h}`, moves: 'How many different winning first moves there are' }[ask],
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: takes ? 'Build the Grundy numbers from a heap of 0 upwards: each is the smallest whole number missing among the heaps you can move to.' : 'A heap’s Grundy number is its size. Write the sizes in binary and XOR them; a winning move brings the XOR to 0.',
      working: [...(takes ? [`Grundy numbers for heaps of 0 to ${h}: ${out.grundy.join(' ')}.`] : []), ...out.lines.slice(1, ask === 'grundy' ? 1 : ask === 'xor' ? 2 : 3)],
    };
  },
  superhet(r) {
    const am = r() < 0.6;
    const [low, high, inter, unit] = am ? ([540, 1600, pick(r, [450, 455, 465] as const), 'kHz'] as const) : ([88, 108, 10.7, 'MHz'] as const);
    const station = am ? 10 * int(r, 55, 159) : int(r, 89, 107);
    const q = 10 * int(r, 3, 12);
    const out = solveSuperhet({ low, high, station, inter, q, stages: 1, side: 'high', unit });
    const ask = pick(r, ['image', 'alpha', 'db', 'cap'] as const);
    const value = Number({ image: out.image, alpha: out.alpha, db: out.db, cap: out.capRatio }[ask].toPrecision(6));
    return {
      prompt: [`A superheterodyne receiver covers ${low} to ${high} ${unit} with an IF of ${inter} ${unit}. Its oscillator runs above the station.`, ...(ask === 'cap' ? [] : [`It is tuned to ${station} ${unit}.`]), ...(ask === 'alpha' || ask === 'db' ? [`There is one tuned circuit before the mixer, with Q = ${q}.`] : [])],
      ask: { image: `The image frequency in ${unit}`, alpha: 'The image rejection ratio (not in dB)', db: 'The image rejection in dB', cap: 'The ratio of largest to smallest tuning capacitance the oscillator needs' }[ask],
      kind: 'number',
      value,
      tolerance: ask === 'image' ? 0.01 : ask === 'db' ? 0.1 : value * 0.01,
      answer: ask === 'image' ? showSuperhetFreq(value) : showSuperhet(value),
      hint: ask === 'image' ? 'The image lies one IF beyond the oscillator, on the far side from the station.' : ask === 'cap' ? 'Find the oscillator frequency at each end of the band. Frequency goes as 1/√C, so the capacitance ratio is the frequency ratio squared.' : 'Find the image, then ρ = f_i/f_s − f_s/f_i and α = √(1 + Q²ρ²).',
      working: ask === 'image' ? out.lines.slice(0, 2) : ask === 'cap' ? [out.lines[4]!] : out.lines.slice(1, ask === 'db' ? 4 : 3),
    };
  },
  greibach(r) {
    const letters = ['a', 'b', 'c', 'd', 'e', 'f'];
    const ask = pick(r, ['recursion', 'total', 'steps'] as const);
    if (ask === 'steps') {
      const n = int(r, 4, 20);
      const cnf = r() < 0.5;
      return {
        prompt: [`A word of ${n} letters is generated by a grammar in ${cnf ? 'Chomsky' : 'Greibach'} normal form.`],
        ask: 'Steps in its derivation',
        kind: 'number',
        value: cnf ? 2 * n - 1 : n,
        tolerance: 0,
        answer: String(cnf ? 2 * n - 1 : n),
        hint: cnf ? 'n − 1 steps use A → BC and n steps use A → a.' : 'Every rule starts with one terminal, so count the letters each step adds.',
        working: [cnf ? `n − 1 = ${n - 1} steps grow the string to ${n} variables and ${n} steps turn them into letters: ${2 * n - 1}.` : `Each step adds exactly one letter, so ${n} letters take ${n} steps.`],
      };
    }
    const k = int(r, 1, 3);
    const m = int(r, 1, 3);
    const rec = letters.slice(0, k).map((x) => `A${x}`);
    const base = letters.slice(k, k + m);
    const text = `A → ${[...rec, ...base].join(' | ')}`;
    const out = solveGreibach(parseGreibach(text, 'a').values!);
    const value = ask === 'total' ? out.rules.length : out.rules.filter((x) => x.head === 'A').length;
    return {
      prompt: [text, 'Left recursion is removed without ε-rules, using A → β | βA′ and A′ → α | αA′.'],
      ask: ask === 'total' ? 'Rules in the new grammar, for A and A′ together' : 'Rules with A on the left in the new grammar',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Each β gives two rules for A, and each α gives two rules for A′.',
      working: [`α is ${letters.slice(0, k).join(', ')} and β is ${base.join(', ')}.`, ...out.lines, ask === 'total' ? `2 × ${m} + 2 × ${k} = ${value}.` : `2 × ${m} = ${value}.`],
    };
  },
  influence(r) {
    const span = 2 * int(r, 4, 12);
    const a = int(r, 2, span - 2);
    const p = 10 * int(r, 2, 12);
    const q = 10 * int(r, 2, 12);
    const d = int(r, 1, 4);
    const ask = pick(r, ['peak', 'moment', 'shear', 'absolute'] as const);
    const out = solveInfluence({ span, section: a, loads: ask === 'peak' ? [{ p, back: 0 }] : [{ p, back: 0 }, { p: q, back: d }] });
    const value = Number({ peak: out.peak, moment: out.moment.value, shear: out.shear.value, absolute: out.absolute.value }[ask].toPrecision(6));
    return {
      prompt: [
        `A simply supported beam AB spans ${span} m.${ask === 'absolute' ? '' : ` The section is ${a} m from A.`}`,
        ...(ask === 'peak' ? [] : [`Two wheel loads cross from A to B: ${p} kN in front and ${q} kN ${d} m behind it.`]),
      ],
      ask: { peak: 'Largest ordinate of the influence line for moment at the section, in m', moment: 'Largest bending moment at the section, in kN·m', shear: 'Largest positive shear at the section (left reaction less the loads to the left), in kN', absolute: 'Largest bending moment anywhere in the beam, in kN·m' }[ask],
      kind: 'number',
      value,
      tolerance: Math.max(0.01, value * 0.01),
      answer: showInfluence(value),
      hint: { peak: 'The line is a triangle with its peak a(L − a)/L at the section.', moment: 'Try each load on the section. Multiply each load by the ordinate under it.', shear: 'Try each load just to the right of the section. Loads to the left have negative ordinates.', absolute: 'Put midspan halfway between a load and the resultant. The moment under that load is a candidate; try both loads, and one load alone.' }[ask],
      working: ask === 'peak' ? [out.lines[0]!] : ask === 'moment' ? [out.lines[0]!, out.lines[2]!] : ask === 'shear' ? [out.lines[1]!, out.lines[3]!] : [out.lines[5]!],
    };
  },
  optimisers(r) {
    const a = int(r, 1, 4);
    const x0 = pick(r, [-5, -4, -2, 2, 3, 4, 5] as const);
    const rate = pick(r, [0.05, 0.1, 0.2] as const);
    const beta = pick(r, [0.5, 0.8, 0.9] as const);
    const ask = pick(r, ['sgd', 'momentum', 'limit', 'rmsprop', 'adam'] as const);
    // Only x matters: starting at y = 0 leaves y there.
    const run = solveOptimisers({ a, b: 1, x0, y0: 0, rate, beta, steps: 2 }).runs;
    const s = showOptimiser;
    const { rows } = ask === 'momentum' ? run.momentum : ask === 'rmsprop' ? run.rmsprop : ask === 'adam' ? run.adam : run.sgd;
    const [p0, p1, p2] = [rows[0]!, rows[1]!, rows[2]!];
    const value = Number((ask === 'limit' ? 2 / a : ask === 'rmsprop' || ask === 'adam' ? p1.x : p2.x).toPrecision(6));
    const g0 = a * x0;
    const setup = `The loss is f(w) = ${s(a / 2)}·w², so the gradient is ${a}·w.`;
    return {
      prompt:
        ask === 'limit'
          ? [setup, 'Plain gradient descent uses a fixed learning rate η.']
          : [setup, `Start at w = ${s(x0)} with η = ${rate}${ask === 'momentum' ? ` and β = ${beta}` : ''}.`, { sgd: 'Use plain gradient descent.', momentum: 'Use momentum: v ← βv + g, w ← w − ηv, with v = 0 at first.', rmsprop: 'Use RMSProp: s ← 0.9s + 0.1g², w ← w − ηg/√s, with s = 0 at first.', adam: 'Use Adam with bias correction, β₁ = 0.9 and β₂ = 0.999.' }[ask]],
      ask: ask === 'limit' ? 'The rate η at and above which it no longer converges' : ask === 'sgd' || ask === 'momentum' ? 'w after 2 steps' : 'w after 1 step',
      kind: 'number',
      value,
      tolerance: Math.max(0.002, Math.abs(value) * 0.005),
      answer: s(value),
      hint: { limit: 'Each step multiplies w by 1 − ηa. That must stay between −1 and 1.', sgd: 'Each step multiplies w by 1 − ηa.', momentum: 'Work out v after each step. The second v includes β times the first.', rmsprop: 'After one step s = 0.1g², so g/√s is ±1/√0.1.', adam: 'After bias correction the first m̂ is g and the first ŝ is g².' }[ask],
      working: {
        limit: [`|1 − ${a}η| < 1 gives η < 2/${a} = ${s(2 / a)}.`],
        sgd: [`w₁ = ${s(p0.x)} − ${rate} × ${s(g0)} = ${s(p1.x)}.`, `w₂ = ${s(p1.x)} − ${rate} × ${s(a * p1.x)} = ${s(p2.x)}.`],
        momentum: [`v₁ = ${s(g0)}, so w₁ = ${s(p1.x)}.`, `v₂ = ${beta} × ${s(g0)} + ${s(a * p1.x)} = ${s(beta * g0 + a * p1.x)}, so w₂ = ${s(p2.x)}.`],
        rmsprop: [`g = ${s(g0)}, s = 0.1 × ${s(g0 * g0)} = ${s(0.1 * g0 * g0)}, √s = ${s(Math.sqrt(0.1) * Math.abs(g0))}.`, `w₁ = ${s(p0.x)} − ${rate} × ${s(g0)}/${s(Math.sqrt(0.1) * Math.abs(g0))} = ${s(p1.x)}.`],
        adam: [`m̂ = g = ${s(g0)} and ŝ = g², so m̂/√ŝ = ${g0 > 0 ? '1' : '−1'}.`, `w₁ = ${s(p0.x)} ${g0 > 0 ? '−' : '+'} ${rate} = ${s(p1.x)}.`],
      }[ask],
    };
  },
  cellular(r) {
    const [i, j] = pick(r, [[1, 1], [2, 0], [2, 1], [3, 0], [2, 2], [3, 1]] as const);
    const cluster = i * i + i * j + j * j;
    const channels = cluster * 5 * int(r, 6, 20);
    const radius = pick(r, [0.5, 1, 1.5, 2, 3, 5] as const);
    const cells = cluster * int(r, 5, 20);
    const exponent = pick(r, [3, 4] as const);
    const sectors = pick<CellularSectors>(r, [1, 3]);
    const out = solveCellular({ i, j, channels, radius, cells, exponent, wanted: 15, sectors });
    const ask = pick(r, ['channels', 'distance', 'capacity', 'db'] as const);
    const value = Number({ channels: channels / cluster, distance: out.distance, capacity: out.capacity, db: out.db }[ask].toPrecision(6));
    const heard = CELLULAR_SECTORS[sectors];
    return {
      prompt: [
        `A cellular network of hexagonal cells reuses its channels with the shift i = ${i}, j = ${j}.`,
        ...{ channels: [`It owns ${channels} channels.`], distance: [`Each cell has a radius of ${radius} km.`], capacity: [`It owns ${channels} channels and has ${cells} cells.`], db: [`The path-loss exponent is ${exponent}. Count ${heard} co-channel cells${sectors > 1 ? `, because each cell has ${sectors} sectors` : ''}, each at the reuse distance.`] }[ask],
      ],
      ask: { channels: 'Channels in each cell', distance: 'Reuse distance D in km', capacity: 'Calls the whole network can carry at once', db: 'Signal-to-interference ratio in dB' }[ask],
      kind: 'number',
      value,
      tolerance: ask === 'distance' ? value * 0.01 : ask === 'db' ? 0.1 : 0,
      answer: ask === 'channels' || ask === 'capacity' ? String(value) : showCellular(value),
      hint: { channels: 'Find N = i² + ij + j² and share the channels among N cells.', distance: 'D = R√(3N) with N = i² + ij + j².', capacity: 'Each cluster of N cells uses every channel once. Count the clusters.', db: 'SIR = (√(3N))ⁿ divided by the number of interfering cells. Then take 10 log₁₀.' }[ask],
      working: [out.lines[0]!, out.lines[{ channels: 2, distance: 1, capacity: 3, db: 4 }[ask]]!],
    };
  },
  weibull(r) {
    const shape = pick(r, [0.5, 0.8, 1, 1.5, 2, 2.5, 3] as const);
    const scale = 100 * int(r, 2, 20);
    const t = Math.round((scale * int(r, 2, 12)) / 10);
    const n = int(r, 5, 12);
    const i = int(r, 1, n);
    const s = showWeibull;
    const ask = pick(r, ['reliability', 'b10', 'hazard', 'rank', 'conditional'] as const);
    const rel = weibullReliability(shape, scale, t);
    const both = weibullReliability(shape, scale, 2 * t);
    const value = Number({ reliability: rel, b10: scale * (-Math.log(0.9)) ** (1 / shape), hazard: 1000 * (shape / scale) * (t / scale) ** (shape - 1), rank: (100 * (i - 0.3)) / (n + 0.4), conditional: both / rel }[ask].toPrecision(6));
    const life = `The life of a part in hours follows a Weibull distribution with shape β = ${shape} and scale η = ${scale}.`;
    return {
      prompt: ask === 'rank' ? [`${n} parts are run until all have failed. The times are sorted for a Weibull plot.`, 'Use Benard’s formula for the median rank.'] : ask === 'conditional' ? [life, `One part has already run for ${t} hours without failing.`] : [life],
      ask: { reliability: `Probability that it lasts ${t} hours`, b10: 'Time in hours by which 10% have failed', hazard: `Failure rate at ${t} hours, in failures per 1000 hours`, rank: `Median rank of failure number ${i}, in %`, conditional: `Probability that it runs ${t} hours more` }[ask],
      kind: 'number',
      value,
      tolerance: Math.max(ask === 'rank' || ask === 'b10' ? 0.05 : 0.0005, value * 0.01),
      answer: s(value).includes('^') ? value.toFixed(8) : s(value),
      hint: { reliability: 'R(t) = e^−(t/η)^β.', b10: 'Set R(t) = 0.9 and solve: t = η(−ln 0.9)^(1/β).', hazard: 'h(t) = (β/η)(t/η)^(β − 1). Then multiply by 1000.', rank: 'F = (i − 0.3)/(n + 0.4).', conditional: 'Divide the chance of reaching the later age by the chance of reaching this one.' }[ask],
      working: {
        reliability: [`t/η = ${s(t / scale)}, and (t/η)^β = ${s((t / scale) ** shape)}.`, `R = e^−${s((t / scale) ** shape)} = ${s(rel)}.`],
        b10: [`−ln 0.9 = 0.1054, and 0.1054^(1/${shape}) = ${s((-Math.log(0.9)) ** (1 / shape))}.`, `t = ${scale} × ${s((-Math.log(0.9)) ** (1 / shape))} = ${s(value)} hours.`],
        hazard: [`h = (${shape}/${scale}) × ${s(t / scale)}^${s(shape - 1)} = ${s(value / 1000)} per hour, or ${s(value)} per 1000 hours.`],
        rank: [`(${i} − 0.3)/(${n} + 0.4) = ${s(value / 100)}, or ${s(value)}%.`],
        conditional: [`R(${t}) = ${s(rel)} and R(${2 * t}) = ${s(both)}.`, `R(${2 * t})/R(${t}) = ${s(both / rel)}.`],
      }[ask],
    };
  },
  jobseq(r) {
    const n = int(r, 5, 7);
    const profits = new Set<number>();
    while (profits.size < n) profits.add(5 * int(r, 1, 20));
    // Different profits, so only one set of jobs is best.
    const jobs = [...profits].map((profit, i) => ({ name: 'ABCDEFG'[i]!, profit, deadline: int(r, 1, 4) }));
    const out = solveJobSeq({ jobs });
    const ask = pick(r, ['profit', 'count', 'lost'] as const);
    const value = ask === 'profit' ? out.profit : ask === 'count' ? out.done.length : [...profits].reduce((a, x) => a + x, 0) - out.profit;
    return {
      prompt: ['Each job takes one hour on a single machine and pays only if it finishes by its deadline (in hours):', jobs.map((j) => `${j.name}: profit ${j.profit}, deadline ${j.deadline}`).join('; ') + '.', 'Jobs are chosen to earn the most in all.'],
      ask: { profit: 'Largest total profit', count: 'How many jobs are done in the best plan', lost: 'Total profit of the jobs that are dropped' }[ask],
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: 'Take the jobs from the largest profit down. Put each in the latest free hour at or before its deadline.',
      working: [...out.steps.map((x) => x.note), ...(ask === 'lost' ? [`Dropped: ${out.dropped.join(', ') || 'none'}, worth ${value}.`] : [])],
    };
  },
  dispatch(r) {
    const unit = () => ({ a: 0, b: int(r, 4, 7), c: pick(r, [0.002, 0.004, 0.005, 0.008] as const), min: 0, max: 100000 });
    const units = [unit(), unit()];
    // Large enough that both units run, so no limit matters.
    const demand = 50 * int(r, 16, 30);
    const out = solveDispatch({ units, demand });
    const ask = pick(r, ['lambda', 'p1', 'p2'] as const);
    const value = Number((ask === 'lambda' ? out.lambda! : out.shares[ask === 'p1' ? 0 : 1]!.p).toPrecision(6));
    return {
      prompt: [
        ...units.map((u, i) => `Unit ${i + 1} has the incremental cost dF/dP = ${u.b} + ${showDispatch(2 * u.c)}·P₍${i + 1}₎ ₹/MWh, with P in MW.`.replace('₍1₎', '₁').replace('₍2₎', '₂')),
        `Together they supply ${demand} MW at the least cost. Neither reaches a limit, and losses are ignored.`,
      ],
      ask: ask === 'lambda' ? 'The common incremental cost λ in ₹/MWh' : `Output of unit ${ask === 'p1' ? 1 : 2} in MW`,
      kind: 'number',
      value,
      tolerance: ask === 'lambda' ? 0.02 : 1,
      answer: ask === 'lambda' ? showDispatch(value) : showDispatchFine(value),
      hint: 'Set the two incremental costs equal, and use P₁ + P₂ = the demand.',
      working: [`Equal costs: ${units[0]!.b} + ${showDispatch(2 * units[0]!.c)}·P₁ = ${units[1]!.b} + ${showDispatch(2 * units[1]!.c)}·P₂, with P₁ + P₂ = ${demand}.`, `P₁ = ${showDispatchFine(out.shares[0]!.p)} MW and P₂ = ${showDispatchFine(out.shares[1]!.p)} MW, both at λ = ${showDispatch(out.lambda!)} ₹/MWh.`],
    };
  },
  followpos(r) {
    const [x, y] = pick(r, [['a', 'b'], ['b', 'a'], ['0', '1'], ['1', '0']] as const);
    const regex = pick(r, [`(${x}|${y})*${x}${y}`, `(${x}|${y})*${x}${y}${y}`, `(${x}|${y})*${x}${x}`, `${x}*${y}*`, `${x}*${y}${x}*`, `(${x}${y})*${x}`, `(${x}${y}|${y})*`, `${x}(${x}|${y})*${y}`]);
    const out = solveFollowpos(parseFollowpos(regex).values!);
    const ask = pick(r, ['states', 'follow', 'start'] as const);
    const at = int(r, 1, out.symbols.length - 1);
    const value = ask === 'states' ? out.states.length : ask === 'start' ? out.states[0]!.positions.length : out.follow[at - 1]!.length;
    return {
      prompt: [`Take the regular expression ${regex} and add the end marker #.`, 'Number the symbols 1, 2, 3, … from left to right, with # last, and use the followpos method.', ...(ask === 'states' ? ['Count the dead state too, if there is one.'] : [])],
      ask: ask === 'states' ? 'Number of DFA states' : ask === 'start' ? 'How many positions are in the start state?' : `How many positions are in followpos(${at})?`,
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: ask === 'start' ? 'The start state is firstpos of the root. Go past any part that can be empty.' : 'Ask which positions can come straight after each position in some word of the language.',
      working: [...out.follow.slice(0, -1).map((f, i) => `followpos(${i + 1}) = ${showPositions(f)}, for the symbol ${out.symbols[i]}.`), `Start state: ${showPositions(out.states[0]!.positions)}.`, ...(ask === 'states' ? out.lines.slice(1) : [])],
    };
  },
  datacube(r) {
    const mode = pick(r, ['rollup', 'cube'] as const);
    const dims = ['region', 'item', 'year'].slice(0, pick(r, [2, 3]));
    const sizes = dims.map(() => int(r, 2, 4));
    // Every combination occurs once, so the counting formula is exact.
    const combos = sizes.reduce<string[][]>((all, d) => all.flatMap((k) => Array.from({ length: d }, (_, i) => [...k, `v${i}`])), [[]]);
    const out = solveDatacube({ dims, measure: 'sales', rows: combos.map((keys) => ({ keys, value: 1 })), mode });
    const used = out.groupings.filter((g) => g.used);
    const ask = pick(r, ['rows', 'rows', 'groupings', 'subtotals'] as const);
    const value = ask === 'rows' ? out.size : ask === 'groupings' ? used.length : out.size - combos.length;
    return {
      prompt: [`A table has ${dims.map((d, i) => `${sizes[i]} different values of ${d}`).join(', ')}, and every combination occurs.`, `The query ends with GROUP BY ${mode.toUpperCase()}(${dims.join(', ')}).`],
      ask: ask === 'rows' ? 'Rows in the result' : ask === 'groupings' ? 'Number of groupings' : 'Subtotal rows, with the grand total counted as one of them',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: mode === 'cube' ? 'CUBE groups by every subset of the columns. With every combination present, each column adds one extra value, “all”.' : 'ROLLUP drops the columns one at a time from the right, down to the grand total.',
      working: [`Groupings: ${used.map((g) => `${g.name} with ${g.rows.length}`).join(', ')}.`, `Together ${out.size} rows from ${used.length} groupings, of which ${combos.length} are not subtotals.`],
    };
  },
  metastab(r) {
    const clock = pick(r, [50, 100, 200, 250] as const);
    const period = 1e6 / clock;
    const setup = pick(r, [0, 200, 500] as const);
    const stages = pick(r, [2, 2, 3] as const);
    const wait = (stages - 1) * (period - setup);
    // τ is chosen so that e^(t/τ) stays a number a calculator shows easily.
    const tau = Math.round(wait / int(r, 10, 18) / 10) * 10;
    const [data, window] = [pick(r, [1, 2, 5, 10] as const), pick(r, [20, 50, 100] as const)];
    const out = solveMetastab({ clock, data, tau, window, setup, stages, target: 1 });
    const ask = pick(r, ['mtbf', 'mtbf', 'wait', 'events'] as const);
    const value = Number((ask === 'mtbf' ? 10 ** out.log : ask === 'wait' ? wait : out.events).toPrecision(6));
    return {
      prompt: [
        `An asynchronous input that changes ${data} million times a second goes through ${stages} flip-flops in a row, clocked at ${clock} MHz.`,
        `Setup time ${setup} ps, τ = ${tau} ps, T₀ = ${window} ps. There is no other delay between the flip-flops.`,
      ],
      ask: ask === 'mtbf' ? 'Mean time between failures in seconds' : ask === 'wait' ? 'Total settling time t in ps' : 'How many times a second does the input change inside the window T₀?',
      kind: 'number',
      value,
      tolerance: Math.abs(value) * 0.02,
      answer: showMetastab(value),
      hint: ask === 'events' ? 'Multiply T₀ by both rates, in seconds and hertz.' : 'Every flip-flop after the first gives one clock period less the setup time. MTBF = e^(t/τ) / (T₀ · f_clk · f_data).',
      working: [
        `t = ${stages - 1} × (${showMetastab(period)} − ${setup}) = ${showMetastab(wait)} ps, so t/τ = ${showMetastab(wait / tau)}.`,
        `T₀ · f_clk · f_data = ${showFromLog(Math.log10(out.events))} a second.`,
        `MTBF = e^${showMetastab(wait / tau)} / ${showFromLog(Math.log10(out.events))} = ${showFromLog(out.log)} s.`,
      ],
    };
  },
  vectorproc(r) {
    const code = pick(r, [
      ['LV V1, Rx', 'MULVS V2, V1, F0', 'LV V3, Ry', 'ADDVV V4, V2, V3', 'SV Ry, V4'],
      ['LV V1, Rx', 'ADDVS V2, V1, F0', 'SV Rx, V2'],
      ['LV V1, Ra', 'LV V2, Rb', 'MULVV V3, V1, V2', 'SV Rc, V3'],
      ['LV V1, Ra', 'MULVS V2, V1, F0', 'ADDVV V3, V1, V2', 'SV Rb, V3'],
      ['LV V1, Ra', 'LV V2, Rb', 'ADDVV V3, V1, V2', 'MULVS V4, V3, F0', 'SV Rc, V4'],
    ] as const);
    const [memPorts, chaining, n] = [pick(r, [1, 1, 2] as const), pick(r, [true, true, false] as const), 50 * int(r, 1, 10)];
    const out = solveVector(parseVector({ code: code.join('\n'), n: String(n), mvl: '64', overhead: '15', memPorts, chaining }).values!);
    const ask = pick(r, ['chimes', 'cycles', 'strips'] as const);
    const value = ask === 'chimes' ? out.convoys.length : ask === 'strips' ? out.strips : out.strips * (15 + 40) + n * out.convoys.length;
    return {
      prompt: [
        ...code,
        `The machine has ${memPorts} load/store unit${memPorts === 1 ? '' : 's'}, one adder and one multiplier, ${chaining ? 'with chaining' : 'without chaining'}. Instructions stay in order.`,
        ...(ask === 'chimes' ? [] : [`Vector registers hold 64 elements and the loop handles n = ${n}.`]),
        ...(ask === 'cycles' ? ['Each strip costs 15 cycles of loop overhead and 40 cycles of start-up in all.'] : []),
      ],
      ask: ask === 'chimes' ? 'Number of convoys (chimes)' : ask === 'strips' ? 'How many strips does strip mining make?' : 'Total time in cycles',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: ask === 'strips' ? 'Divide n by the register length and round up.' : `Start a new convoy when a unit is already taken${chaining ? '' : ' or when an operand is made in the same convoy'}.${ask === 'cycles' ? ' Then T = strips × (overhead + start-up) + n × chimes.' : ''}`,
      working: [
        ...(ask === 'strips' ? [] : [out.convoys.map((x, i) => `Convoy ${i + 1}: ${x.items.map((k) => code[k]).join('; ')}`).join('. ') + '.']),
        ...(ask === 'chimes' ? [`That is ${out.convoys.length}.`] : [`Strips: ⌈${n}/64⌉ = ${out.strips}.`]),
        ...(ask === 'cycles' ? [`T = ${out.strips} × (15 + 40) + ${n} × ${out.convoys.length} = ${value} cycles.`] : []),
      ],
    };
  },
  noisefig(r) {
    const n = pick(r, [2, 2, 3] as const);
    const stages = Array.from({ length: n }, (_, i) => ({ name: `Stage ${i + 1}`, gain: 10 * int(r, 1, 2), nf: 10 * Math.log10(int(r, 2, 11)) }));
    const factors = stages.map((x) => Math.round(10 ** (x.nf / 10)));
    const gains = stages.map((x) => 10 ** (x.gain / 10));
    const f = friisFactor(stages);
    const ask = pick(r, ['f', 'nf', 'te'] as const);
    const value = Number((ask === 'f' ? f : ask === 'nf' ? 10 * Math.log10(f) : 290 * (f - 1)).toPrecision(6));
    const terms = factors.map((x, i) => (i ? `(${x} − 1)/${gains.slice(0, i).reduce((p, g) => p * g, 1)}` : String(x)));
    return {
      prompt: [`${n === 2 ? 'Two' : 'Three'} amplifiers are connected one after another.`, ...stages.map((x, i) => `${x.name}: gain ${x.gain} dB, noise factor F = ${factors[i]} (a plain ratio)`)],
      ask: ask === 'f' ? 'Noise factor F of the chain, as a plain ratio' : ask === 'nf' ? 'Noise figure of the chain in dB' : 'Noise temperature of the chain in kelvin, with T₀ = 290 K',
      kind: 'number',
      value,
      tolerance: ask === 'te' ? 2 : 0.02,
      answer: showNoise(value),
      hint: 'Change the gains to plain ratios (10 dB is 10, 20 dB is 100). Then F = F₁ + (F₂ − 1)/G₁ + …',
      working: [`F = ${terms.join(' + ')} = ${showNoise(f)}.`, ...(ask === 'nf' ? [`NF = 10 log₁₀ ${showNoise(f)} = ${showNoise(value)} dB.`] : ask === 'te' ? [`Tₑ = 290 × (${showNoise(f)} − 1) = ${showNoise(value)} K.`] : [])],
    };
  },
  ahp(r) {
    const ask = pick(r, ['weight', 'score', 'cr'] as const);
    if (ask === 'cr') {
      const n = int(r, 3, 6);
      const lambda = Number((n + int(r, 5, 60) / 100).toFixed(2));
      const ci = (lambda - n) / (n - 1);
      const ri = AHP_RANDOM_INDEX[n - 1]!;
      const value = Number((ci / ri).toPrecision(6));
      return {
        prompt: [`Pairwise judgements of ${n} criteria have the largest eigenvalue λmax = ${lambda}.`, `The random index for n = ${n} is RI = ${ri}.`],
        ask: 'Consistency ratio CR',
        kind: 'number',
        value,
        tolerance: 0.002,
        answer: showAhp(value),
        hint: 'CI = (λmax − n)/(n − 1), then CR = CI/RI.',
        working: [`CI = (${lambda} − ${n})/${n - 1} = ${showAhp(ci)}.`, `CR = ${showAhp(ci)}/${ri} = ${showAhp(value)}, ${value <= 0.1 ? 'within' : 'above'} the usual limit of 0.1.`],
      };
    }
    // Judgements that agree with each other, so every method gives the same weights.
    const [p, q] = [int(r, 2, 4), int(r, 1, 2)];
    const raw = [p * q, q, 1];
    const total = p * q + q + 1;
    const options = ['Alpha', 'Beta'].map((name) => ({ name, scores: raw.map(() => int(r, 3, 10)) }));
    const out = solveAhp({ criteria: ['Cost', 'Speed', 'Support'], matrix: raw.map((a) => raw.map((b) => a / b)), options });
    const value = Number((ask === 'weight' ? out.weights[0]! : out.totals[0]!).toPrecision(6));
    return {
      prompt: [
        `Cost is ${p} times as important as Speed, Speed is ${q === 1 ? 'as important as' : `${q} times as important as`} Support, and Cost is ${p * q} times as important as Support.`,
        ...(ask === 'score' ? [`An option scores ${options[0]!.scores.join(', ')} out of 10 on Cost, Speed and Support.`] : []),
      ],
      ask: ask === 'weight' ? 'Weight of Cost, with all weights adding up to 1' : 'Weighted score of the option out of 10',
      kind: 'number',
      value,
      tolerance: ask === 'weight' ? 0.006 : 0.06,
      answer: showAhp(value),
      hint: 'These judgements agree exactly, so the weights are in the ratio Cost : Speed : Support. Divide by their sum.',
      working: [`The ratio is ${raw.join(' : ')}, with the sum ${total}. The weights are ${out.weights.map(showAhp).join(', ')}.`, ...(ask === 'score' ? [`Score = (${options[0]!.scores.map((x, i) => `${x}×${raw[i]}`).join(' + ')})/${total} = ${showAhp(value)}.`] : [])],
    };
  },
  vanderwaals(r) {
    const gas = pick<VdwGas>(r, ['co2', 'n2', 'o2', 'nh3']);
    const { name, a, b } = VDW_GASES[gas];
    // Hot enough that every state is a gas.
    const t = 10 * int(r, 42, 60);
    const v = pick(r, [0.25, 0.4, 0.5, 0.8, 1, 2] as const);
    const out = solveVdw({ gas, t, volume: v, n: 1 });
    const ask = pick(r, ['p', 'p', 'z', 'tc'] as const);
    const value = Number((ask === 'p' ? out.p : ask === 'z' ? out.z : out.critical.t).toPrecision(6));
    return {
      prompt: [`For ${name}, a = ${a} L²·bar/mol² and b = ${b} L/mol. Take R = 0.08314 L·bar/(mol·K).`, ...(ask === 'tc' ? [] : [`One mole fills ${v} L at ${t} K and follows the van der Waals equation.`])],
      ask: ask === 'p' ? 'Pressure in bar' : ask === 'z' ? 'Compressibility factor Z' : 'Critical temperature in K',
      kind: 'number',
      value,
      tolerance: ask === 'z' ? 0.005 : Math.abs(value) * 0.005,
      answer: showVdw(value),
      hint: ask === 'tc' ? 'At the critical point T = 8a/(27Rb).' : `p = RT/(v − b) − a/v²${ask === 'z' ? ', then Z = pv/RT' : ''}.`,
      working: ask === 'tc' ? [`T = 8 × ${a} / (27 × 0.08314 × ${b}) = ${showVdw(value)} K.`] : [out.lines[2]!, ...(ask === 'z' ? [`Z = ${showVdw(out.p)} × ${v} / (0.08314 × ${t}) = ${showVdw(out.z)}.`] : [])],
    };
  },
  debruijn(r) {
    const ask = pick(r, ['line', 'rings', 'step', 'arrows'] as const);
    if (ask === 'step') {
      const [k, n] = pick(r, [[2, 3], [2, 4], [3, 2]] as const);
      const out = solveDebruijn({ k, n, own: '' });
      // From the second word on, and never the last, so there is something to work out.
      const i = int(r, 2, out.steps.length - 2);
      const s = out.steps[i]!;
      const before = out.line.slice(0, i + n - 1);
      return {
        prompt: [`A De Bruijn sequence for words of ${n} digits from 0 to ${k - 1} is built from left to right.`, `Rule: write the largest digit whose new word of ${n} has not appeared yet. So far: ${before}`],
        ask: 'Next digit',
        kind: 'number',
        value: Number(s.digit),
        tolerance: 0,
        answer: s.digit,
        hint: `Look at the last ${n - 1 === 1 ? 'digit' : `${n - 1} digits`}, ${s.node}. Try ${k - 1} first, and check whether that word is already there.`,
        working: [s.note],
      };
    }
    const [k, n] = ask === 'rings' ? pick(r, [[2, 3], [2, 4], [2, 5], [3, 2]] as const) : [int(r, 2, 6), int(r, 2, 4)];
    const words = k ** n;
    if (ask === 'rings') {
      const value = countDebruijnRings(k, n);
      const f = k === 2 ? 2 : 6;
      return {
        prompt: [`De Bruijn sequences over ${k} letters contain every word of ${n} letters once. Turns of the same ring count as one.`],
        ask: 'Number of different rings',
        kind: 'number',
        value,
        tolerance: 0,
        answer: String(value),
        hint: 'Use (k!)^(k^(n−1)) / k^n.',
        working: [`k! = ${f}, k^(n−1) = ${k ** (n - 1)}, k^n = ${words}.`, `${f}^${k ** (n - 1)} / ${words} = ${value}.`],
      };
    }
    const value = ask === 'line' ? words + n - 1 : words;
    return {
      prompt: ask === 'line' ? [`A keypad has ${k} keys and the code has ${n} digits. The lock opens as soon as the last ${n} keys pressed match the code.`, 'You type a De Bruijn sequence as one line.'] : [`The De Bruijn graph for words of ${n} letters over ${k} letters has one point for every word of ${n - 1}.`],
      ask: ask === 'line' ? 'Fewest key presses that are certain to open it' : 'Number of arrows in the graph, loops included',
      kind: 'number',
      value,
      tolerance: 0,
      answer: String(value),
      hint: ask === 'line' ? 'Each press after the first few finishes one new word. How many words are there?' : 'Every arrow is one word of n letters.',
      working: ask === 'line' ? [`There are ${k}^${n} = ${words} codes.`, `The first ${n - 1} press${n === 2 ? ' finishes' : 'es finish'} no code, so ${words} + ${n - 1} = ${value}.`] : [`There are ${k}^${n - 1} = ${k ** (n - 1)} points, each with ${k} arrows out.`, `${k ** (n - 1)} × ${k} = ${value}.`],
    };
  },
  ssdgc(r) {
    const ask = pick(r, ['wa', 'life', 'over', 'copies'] as const);
    if (ask === 'copies') {
      const names = ['A', 'B', 'C', 'D', 'E', 'F'];
      const again = Array.from({ length: 7 }, () => pick(r, names));
      const out = solveSsd({ blocks: 4, pages: 3, writes: [...names, ...again] });
      return {
        prompt: [
          'An SSD has 4 blocks of 3 pages and starts empty. Block 4 is the spare. Pages are written in order into blocks 1, 2 and 3.',
          'When no free page is left, it takes the block with the most stale pages (then the fewest erases, then the lowest number), copies its live pages to the spare, erases it and makes it the new spare. The old copy of a page is stale as soon as the page is written again.',
          `The computer writes: ${[...names, ...again].join(' ')}`,
        ],
        ask: 'Pages copied by garbage collection',
        kind: 'number',
        value: out.copied,
        tolerance: 0,
        answer: String(out.copied),
        hint: 'The first 9 writes fill blocks 1 to 3. Mark every old copy as stale, then see which block the tenth write empties.',
        working: [...out.steps.filter((s) => s.kind === 'collect').map((s) => s.note), `Copied in all: ${out.copied}.`],
      };
    }
    if (ask === 'over') {
      const data = pick(r, [100, 200, 240, 400, 480, 500, 800]);
      const flash = data + pick(r, [12, 20, 28, 40, 56, 80]);
      const value = Number((((flash - data) / data) * 100).toPrecision(6));
      return {
        prompt: [`An SSD contains ${flash} GB of flash but offers ${data} GB to the user.`],
        ask: 'Over-provisioning in %',
        kind: 'number',
        value,
        tolerance: 0.06,
        answer: showSsd(value),
        hint: 'Divide the hidden space by the space the user sees.',
        working: [`(${flash} − ${data})/${data} = ${showSsd(value)}%.`],
      };
    }
    const host = int(r, 4, 20) * 10;
    const copied = int(r, 2, 30) * 5;
    const wa = (host + copied) / host;
    if (ask === 'wa') {
      const value = Number(wa.toPrecision(6));
      return {
        prompt: [`A computer writes ${host} GB to an SSD. Garbage collection copies another ${copied} GB inside the drive.`],
        ask: 'Write amplification',
        kind: 'number',
        value,
        tolerance: 0.006,
        answer: showSsd(value),
        hint: 'Divide everything written to the flash by what the computer wrote.',
        working: [`(${host} + ${copied})/${host} = ${showSsd(value)}.`],
      };
    }
    const [cap, cycles, amp] = [pick(r, [250, 500, 1000, 2000]), pick(r, [600, 1000, 1500, 3000]), pick(r, [1.25, 1.5, 2, 2.5, 4])];
    const value = Number(((cap * cycles) / amp / 1000).toPrecision(6));
    return {
      prompt: [`A ${cap} GB SSD can erase each cell ${cycles} times. Its write amplification is ${amp}, and wear is spread evenly.`],
      ask: 'Data the computer can write in its lifetime, in TB (1 TB = 1000 GB)',
      kind: 'number',
      value,
      tolerance: Math.max(0.5, value * 0.002),
      answer: showSsd(value),
      hint: 'The flash can take capacity × cycles. Only 1/WA of that is data from the computer.',
      working: [`Flash writes: ${cap} × ${cycles} = ${cap * cycles} GB = ${(cap * cycles) / 1000} TB.`, `Divide by ${amp}: ${showSsd(value)} TB.`],
    };
  },
  wavestring(r) {
    const ask = pick(r, ['freq', 'speed', 'b', 'ratio'] as const);
    const L = pick(r, [0.5, 0.8, 1, 1.25, 1.6, 2]);
    const n = int(r, 2, 5);
    if (ask === 'freq' || ask === 'speed') {
      const c = int(r, 4, 30) * 10;
      const mu = pick(r, [0.001, 0.002, 0.004, 0.005]);
      const value = Number((ask === 'freq' ? (n * c) / (2 * L) : Math.sqrt((c * 2) / (10 * mu)) / (2 * L)).toPrecision(6));
      const tension = (c * 2) / 10;
      return {
        prompt: ask === 'freq' ? [`Waves travel at ${c} m/s on a string of ${L} m that is fixed at both ends.`] : [`A string of ${L} m is fixed at both ends. Its tension is ${tension} N and its mass is ${mu} kg for each metre.`],
        ask: ask === 'freq' ? `Frequency of harmonic ${n} in Hz` : 'Lowest frequency in Hz',
        kind: 'number',
        value,
        tolerance: Math.max(0.06, value * 0.003),
        answer: showString(value),
        hint: ask === 'freq' ? 'fₙ = nc/(2L).' : 'First c = √(T/μ), then f₁ = c/(2L).',
        working: ask === 'freq' ? [`f = ${n} × ${c}/(2 × ${L}) = ${showString(value)} Hz.`] : [`c = √(${tension}/${mu}) = ${showString(Math.sqrt(tension / mu))} m/s.`, `f₁ = c/(2 × ${L}) = ${showString(value)} Hz.`],
      };
    }
    const h = int(r, 2, 12);
    const [top, bottom] = pick(r, [[1, 2], [1, 3], [1, 4], [1, 5]] as const);
    const p = top / bottom;
    if (ask === 'b') {
      const value = Number(stringCoefficient(1, 1, p, h).toPrecision(6));
      return {
        prompt: [`A string of length L, fixed at both ends, is pulled aside by ${h} mm at x = L/${bottom} and let go from rest.`, 'u = Σ bₙ sin(nπx/L) cos(nπct/L).'],
        ask: 'b₁ in mm',
        kind: 'number',
        value,
        tolerance: Math.max(0.01, value * 0.004),
        answer: showString(value),
        hint: 'bₙ = 2hL²/(n²π²p(L − p)) · sin(nπp/L), with p the place where it is pulled.',
        working: [`p(L − p) = ${showString(p * (1 - p))} L². So b₁ = 2 × ${h}/(π² × ${showString(p * (1 - p))}) × sin(π/${bottom}).`, `b₁ = ${showString(value)} mm.`],
      };
    }
    const value = Number(((Math.abs(stringCoefficient(n, 1, p, h)) / stringCoefficient(1, 1, p, h)) * 100).toPrecision(6));
    return {
      prompt: [`A string fixed at both ends is pulled aside at x = L/${bottom} and let go from rest.`],
      ask: `Size of harmonic ${n} as a percentage of the first, without its sign`,
      kind: 'number',
      value,
      tolerance: 0.06,
      answer: showString(value),
      hint: 'bₙ is proportional to sin(nπp/L)/n².',
      working: [`|sin(${n}π/${bottom})|/(${n}² × sin(π/${bottom})) = ${showString(value / 100)}, which is ${showString(value)}%.`],
    };
  },
  conv(r) {
    const x = Array.from({ length: pick(r, [3, 4]) }, () => int(r, -2, 4));
    const h = Array.from({ length: pick(r, [2, 3]) }, () => int(r, -1, 3));
    if (!x.some((v) => v !== 0)) x[0] = 1;
    if (!h.some((v) => v !== 0)) h[0] = 1;
    const out = convolve(x, 0, h, 0);
    return {
      prompt: [`x[n] = {${x.map((v) => fmtBeam(v)).join(', ')}} and h[n] = {${h.map((v) => fmtBeam(v)).join(', ')}}, both starting at n = 0.`, 'Find y[n] = x[n] * h[n].'],
      ask: `The ${out.y.length} samples of y, separated by spaces`,
      kind: 'text',
      answer: out.y.map((v) => String(v)).join(' '),
      hint: 'y[n] is the sum of every product x[k] × h[n − k]. The answer has (length of x) + (length of h) − 1 samples.',
      working: [...out.steps, ...out.checks],
    };
  },
  mohr(r) {
    const sx = int(r, -8, 12) * 10;
    let sy = int(r, -8, 12) * 10;
    if (sy === sx) sy -= 30;
    const txy = pick(r, [-1, 1]) * int(r, 1, 8) * 10;
    const out = analyseStress({ sx, sy, txy });
    const what = pick(r, ['s1', 's2', 'tau'] as const);
    const value = what === 's1' ? out.s1 : what === 's2' ? out.s2 : out.tauMax;
    return {
      prompt: ['At a point in a loaded part the plane stress is:', `σx = ${fmtStress(sx)} MPa, σy = ${fmtStress(sy)} MPa, τxy = ${fmtStress(txy)} MPa.`],
      ask: what === 's1' ? 'Larger principal stress σ1 (MPa)' : what === 's2' ? 'Smaller principal stress σ2 (MPa)' : 'Maximum in-plane shear stress (MPa)',
      kind: 'number',
      value,
      tolerance: 0.06,
      answer: fmtStress(Math.round(value * 100) / 100),
      hint: 'Centre = (σx + σy) ÷ 2 and radius = √(((σx − σy) ÷ 2)² + τxy²). The principal stresses are centre ± radius, and the maximum in-plane shear is the radius.',
      working: out.steps.slice(0, what === 'tau' ? 5 : 3),
    };
  },
  rlc(r) {
    const shape = pick(r, ['RL', 'RC', 'RLC'] as const);
    const v = pick(r, [100, 120, 200, 230, 240]);
    const res_ = int(r, 2, 12) * 5;
    const lmH = shape === 'RC' ? null : int(r, 4, 30) * 10;
    const cuF = shape === 'RL' ? null : int(r, 4, 30) * 10;
    const out = analyseAc({ kind: 'series', v, f: 50, r: res_, l: lmH === null ? null : lmH / 1000, c: cuF === null ? null : cuF / 1e6 });
    const what = pick(r, ['current', 'impedance', 'pf'] as const);
    const prompt = [`A series circuit is connected to a ${v} V, 50 Hz supply.`, `R = ${res_} Ω${lmH === null ? '' : `, L = ${lmH} mH`}${cuF === null ? '' : `, C = ${cuF} µF`}.`];
    const hint = 'X_L = 2πfL and X_C = 1 ÷ (2πfC). Z = √(R² + (X_L − X_C)²), I = V ÷ Z, and the power factor is R ÷ Z.';
    const three = (x: number) => String(Number(x.toPrecision(3)));
    if (what === 'current') return { prompt, ask: 'Current (A)', kind: 'number', value: out.i, tolerance: Math.max(0.006, out.i * 0.006), answer: three(out.i), hint, working: out.steps };
    if (what === 'impedance') return { prompt, ask: 'Impedance (Ω)', kind: 'number', value: out.z, tolerance: Math.max(0.06, out.z * 0.006), answer: three(out.z), hint, working: out.steps };
    return { prompt, ask: 'Power factor (a number from 0 to 1)', kind: 'number', value: out.pf, tolerance: 0.0051, answer: three(out.pf), hint, working: [...out.steps, `It is ${out.pfText}; Z = ${eng(out.z, 'Ω')}.`] };
  },
};

export function practiceQuestion(topic: PracticeTopic, seed: number): PracticeQuestion {
  const info = PRACTICE_TOPICS.find((t) => t.id === topic)!;
  const body = BUILDERS[topic](aptitudeRng(seed * 31 + PRACTICE_TOPICS.indexOf(info) * 7919 + 1));
  // Rounding noise such as −3.6e−15 means 0, and a student should see 0.
  if (body.kind === 'number' && body.value !== undefined && body.value !== 0 && Math.abs(body.value) < 1e-12 && (body.tolerance ?? 0) >= 1e-9) Object.assign(body, { value: 0, answer: '0' });
  return { topic, seed, name: info.name, subject: info.subject, href: info.href, difficulty: info.difficulty, ...body };
}

/** A set of questions. With no topics chosen it mixes all of them, never the same topic twice in a row. */
export function practiceSet(seed: number, count: number, topics: readonly PracticeTopic[] = []): PracticeQuestion[] {
  const pool = topics.length ? [...topics] : PRACTICE_TOPICS.map((t) => t.id);
  const r = aptitudeRng(seed);
  const out: PracticeQuestion[] = [];
  let last: PracticeTopic | null = null;
  for (let i = 0; i < count; i++) {
    let topic = pick(r, pool);
    for (let tries = 0; tries < 8 && pool.length > 1 && topic === last; tries++) topic = pick(r, pool);
    last = topic;
    out.push(practiceQuestion(topic, seed + i * 101));
  }
  return out;
}

export interface PracticeVerdict {
  /** Set when the text could not be read as an answer at all; nothing is marked. */
  problem?: string;
  correct: boolean;
}

const tidyText = (s: string) => s.toUpperCase().replace(/[\s,_]/g, '').replace(/[×·]/g, '*').replace(/[−–]/g, '-').replace(/÷/g, '/').replace(/[′’]/g, "'");

export function checkPractice(q: PracticeQuestion, typed: string): PracticeVerdict {
  const t = typed.trim();
  if (!t) return { correct: false, problem: 'Type your answer first.' };
  if (q.kind === 'number') {
    const clean = t.replace(/[−–]/g, '-').replace(/,/g, '').replace(/\s*(kn·m|kn-m|knm|kn|kj|kpa|kbps|m|frames|cylinders|bits|ms|%)\s*$/i, '');
    const frac = /^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(clean);
    const v = frac ? Number(frac[1]) / Number(frac[2]) : /^-?(\d+\.?\d*|\.\d+)(e[+-]?\d{1,3})?$/i.test(clean) ? Number(clean) : NaN;
    if (!Number.isFinite(v)) return { correct: false, problem: 'Type a number, such as 12 or 4.25.' };
    return { correct: Math.abs(v - q.value!) <= (q.tolerance ?? 0) + 1e-9 };
  }
  // A list of numbers: any separators, and a real minus sign, mean the same.
  if (q.topic === 'conv' || q.topic === 'heap' || q.topic === 'avl' || q.topic === 'kmp' || q.topic === 'btree' || q.topic === 'topo' || q.topic === 'counter' || q.topic === 'bellman' || q.topic === 'dft' || q.topic === 'eigen' || q.topic === 'kmeans' || q.topic === 'bva' || q.topic === 'prufer') {
    const list = (s: string) => s.replace(/[−–]/g, '-').replace(/[{}[\]()]/g, ' ').split(/[\s,;]+/).filter(Boolean).map(Number);
    const [mine, right] = [list(t), list(q.answer)];
    if (mine.some((v) => !Number.isFinite(v))) return { correct: false, problem: 'Type the samples as numbers separated by spaces, such as 1 3 6 5 3.' };
    return { correct: mine.length === right.length && mine.every((v, i) => v === right[i]) };
  }
  let a = tidyText(t);
  let b = tidyText(q.answer);
  // Leading zeros do not matter in a plain binary or hexadecimal number, but they do in a fixed-width one.
  if (q.topic === 'base') {
    a = a.replace(/^0(X|B)/, '').replace(/^0+(?=.)/, '');
    b = b.replace(/^0+(?=.)/, '');
  }
  return { correct: a === b };
}

/**
 * The topics most worth practising next: measured topics below 80% mastery, the lowest first,
 * then topics that have been tried but do not have enough answers to measure yet.
 * Topics never tried are not guessed at, so the list is empty until the student has answered something.
 */
export function weakestPracticeTopics(stats: readonly { id: PracticeTopic; mastery: number | null; attempts: number }[], count = 3): PracticeTopic[] {
  const measured = stats.filter((s) => s.mastery !== null && s.mastery < 0.8).sort((a, b) => a.mastery! - b.mastery!);
  const started = stats.filter((s) => s.mastery === null && s.attempts > 0).sort((a, b) => b.attempts - a.attempts);
  return [...measured, ...started].slice(0, count).map((s) => s.id);
}
