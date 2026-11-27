import React, { useState } from 'react';
import { HelpCircle, CheckCircle2, XCircle, RotateCcw, Award } from 'lucide-react';

export default function Quiz() {
  const questions = [
    {
      id: 1,
      question: 'Why did microchip transistors transition from flat 2D to 3D FinFET structures around 20nm?',
      options: [
        'To make them cheaper to package with plastic lids',
        'Because flat transistors leaked electrons even when turned OFF; 3-sided gates wrap the channel to stop leakage',
        'To increase the operating voltage up to 12V',
        'Because copper wires could only be drawn in 3D',
      ],
      correct: 1,
      explanation: 'As channel length shrank below 20nm, sub-threshold leakage drained batteries. Wrapping the gate on 3 sides gave electrostatic control over the channel.',
    },
    {
      id: 2,
      question: 'What is the physical function of a Look-Up Table (LUT) inside an FPGA?',
      options: [
        'A hardwired AND gate connected to a capacitor',
        'A tiny SRAM memory storing the truth table, selected by input address multiplexers',
        'A micro-fan that cools the silicon die',
        'A high-frequency clock oscillator',
      ],
      correct: 1,
      explanation: 'A LUT is simply a small memory block storing output bits. When inputs arrive as address bits, the stored truth-table value is multiplexed out.',
    },
    {
      id: 3,
      question: 'Why are Systolic Arrays predominantly used for AI matrix multiplication (GEMM)?',
      options: [
        'They require higher voltages than standard CPUs',
        'They pulse data across neighbor Processing Elements without instruction fetch overhead, reusing weights to save memory bandwidth',
        'They can only run Python code',
        'They eliminate the need for silicon packaging',
      ],
      correct: 1,
      explanation: 'Reading from DRAM costs 100x more energy than computation. Systolic arrays stream activations across stationary weights, achieving massive throughput.',
    },
    {
      id: 4,
      question: 'In the Back-End-Of-Line (BEOL) metal stack, why are the top metal layers (M10-M15) made significantly thicker?',
      options: [
        'To look shinier under optical microscopes',
        'To minimize resistance for global VDD/GND power delivery and clock distribution trees',
        'Because local logic gates require the highest current',
        'To bond directly to external thermal paste without wires',
      ],
      correct: 1,
      explanation: 'Thick copper wires have lower resistance, preventing IR voltage drop across the die and minimizing clock skew across billions of transistors.',
    },
    {
      id: 5,
      question: 'What is the final file format shipped to a foundry (like TSMC) at the moment of "Tape-out"?',
      options: [
        'A PyTorch .pt model weight checkpoint',
        'A Verilog .v source code file',
        'A binary GDSII or OASIS geometric mask layout stream file',
        'An Arduino .ino sketch',
      ],
      correct: 2,
      explanation: 'GDSII/OASIS files contain the precise geometric polygon coordinates of every wire, contact, and diffusion layer used to manufacture photolithography masks.',
    },
  ];

  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const handleSelect = (qIdx, optIdx) => {
    if (submitted) return;
    setAnswers((prev) => ({
      ...prev,
      [qIdx]: optIdx,
    }));
  };

  const calculateScore = () => {
    let score = 0;
    questions.forEach((q, idx) => {
      if (answers[idx] === q.correct) score++;
    });
    return score;
  };

  const handleReset = () => {
    setAnswers({});
    setSubmitted(false);
  };

  const score = calculateScore();

  return (
    <section id="quiz" className="py-14 border-b border-[var(--border)] bg-[var(--bg-1)]/40">
      <div className="max-w-4xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="mono text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
              <Award className="w-4 h-4" /> Knowledge Check
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--fg)] mt-0.5">
              Hardware Architecture Assessment
            </h2>
            <p className="text-sm text-[var(--fg-2)] mt-1">
              Test your understanding of electronics, logic gates, FinFET transistors, and silicon tape-out.
            </p>
          </div>

          {submitted && (
            <div className="p-3 rounded-2xl bg-[var(--bg-2)] border border-[var(--border)] text-right shrink-0">
              <div className="text-[11px] font-mono text-[var(--fg-3)]">Your Score</div>
              <div className="text-xl font-mono font-black text-cyan-400">
                {score} / {questions.length} ({Math.round((score / questions.length) * 100)}%)
              </div>
            </div>
          )}
        </div>

        {/* Question Cards */}
        <div className="space-y-6">
          {questions.map((q, qIdx) => {
            const selectedOpt = answers[qIdx];
            const isAnswered = selectedOpt !== undefined;

            return (
              <div
                key={q.id}
                className="p-6 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-4"
              >
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-[var(--bg-2)] text-[var(--fg)] font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-[var(--border)]">
                    Q{qIdx + 1}
                  </span>
                  <div className="font-bold text-sm sm:text-base text-[var(--fg)] leading-snug">
                    {q.question}
                  </div>
                </div>

                {/* Options */}
                <div className="space-y-2 pt-1">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = selectedOpt === optIdx;
                    let style = 'bg-[var(--bg-2)] border-[var(--border)] text-[var(--fg-2)] hover:bg-[var(--bg-3)]';

                    if (submitted) {
                      if (optIdx === q.correct) {
                        style = 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold';
                      } else if (isSelected) {
                        style = 'bg-rose-500/20 border-rose-500 text-rose-300 font-bold';
                      } else {
                        style = 'bg-[var(--bg-2)]/50 border-[var(--border)] text-[var(--fg-3)]';
                      }
                    } else if (isSelected) {
                      style = 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-bold';
                    }

                    return (
                      <button
                        key={optIdx}
                        onClick={() => handleSelect(qIdx, optIdx)}
                        className={`w-full p-3.5 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${style}`}
                      >
                        <span>{opt}</span>
                        {submitted && optIdx === q.correct && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 ml-2" />
                        )}
                        {submitted && isSelected && optIdx !== q.correct && (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0 ml-2" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation on submit */}
                {submitted && (
                  <div className="p-3 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] text-xs text-[var(--fg-2)] leading-relaxed">
                    <strong className="text-cyan-400">Explanation:</strong> {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-between pt-2">
          {!submitted ? (
            <button
              onClick={() => setSubmitted(true)}
              disabled={Object.keys(answers).length < questions.length}
              className="px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed text-black font-extrabold text-sm shadow-md transition-all font-mono"
            >
              Submit Assessment ({Object.keys(answers).length}/{questions.length} answered)
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <button
                onClick={handleReset}
                className="px-5 py-2.5 rounded-xl bg-[var(--bg-2)] hover:bg-[var(--bg-3)] border border-[var(--border)] text-[var(--fg)] text-xs font-mono font-bold flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" /> Retake Assessment
              </button>
              <span className="text-xs font-mono text-[var(--fg-3)]">
                {score === questions.length ? '🎉 Perfect Score! You understand modern silicon architecture.' : 'Review explanations above to reinforce your mental model.'}
              </span>
            </div>
          )}
        </div>

      </div>
    </section>
  );
}
