"use client";

import React, { useState } from "react";

interface TextEditorToolsProps {
  text: string;
  onApply: (newText: string) => void;
  language?: 'id' | 'en';
}

export default function TextEditorTools({ text, onApply, language = 'id' }: TextEditorToolsProps) {
  const [activeTool, setActiveTool] = useState<'grammar' | 'readability' | 'paraphraser' | 'ai' | null>(null);
  const [result, setResult] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [showResult, setShowResult] = useState<boolean>(false);

  // Simulasi Grammar Checker
  const handleGrammarCheck = () => {
    if (!text.trim()) return alert('Tulis teks terlebih dahulu!');
    setLoading(true);
    setActiveTool('grammar');
    
    // Simulasi koreksi grammar (mock)
    setTimeout(() => {
      let corrected = text;
      
      // Contoh koreksi sederhana (mock)
      const corrections: { [key: string]: string } = {
        'saya': 'Saya',
        'aku': 'Aku',
        'kamu': 'Kamu',
        'dari pada': 'daripada',
        'di mana': 'di mana',
        'ke mana': 'ke mana',
        'yang mana': 'yang',
        'sehingga': 'sehingga',
        'karena': 'karena',
        'tetapi': 'tetapi',
      };
      
      // Perbaiki kapitalisasi awal kalimat (mock)
      const sentences = corrected.split('. ');
      const fixedSentences = sentences.map((sent, idx) => {
        if (idx === 0) {
          return sent.charAt(0).toUpperCase() + sent.slice(1);
        }
        return sent;
      });
      corrected = fixedSentences.join('. ');
      
      // Perbaiki beberapa kata umum (mock)
      Object.keys(corrections).forEach((key) => {
        const regex = new RegExp(`\\b${key}\\b`, 'gi');
        corrected = corrected.replace(regex, corrections[key]);
      });
      
      // Tambahkan tanda baca yang hilang (mock)
      if (!corrected.endsWith('.') && !corrected.endsWith('!') && !corrected.endsWith('?')) {
        corrected += '.';
      }
      
      setResult(`✅ Grammar Check selesai!\n\n📝 Sebelum:\n${text}\n\n📝 Sesudah:\n${corrected}`);
      setShowResult(true);
      setLoading(false);
    }, 1500);
  };

  // Simulasi Readability Tool
  const handleReadabilityCheck = () => {
    if (!text.trim()) return alert('Tulis teks terlebih dahulu!');
    setLoading(true);
    setActiveTool('readability');
    
    setTimeout(() => {
      const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
      const words = text.split(/\s+/).filter(w => w.length > 0);
      const avgWordsPerSentence = (words.length / sentences.length).toFixed(1);
      
      const longSentences = sentences.filter(s => s.split(/\s+/).length > 25);
      const passiveVoice = text.match(/\b(di|ter|ber)\w+/gi) || [];
      
      let analysis = `📊 Analisis Readability\n\n`;
      analysis += `📝 Total Kata: ${words.length}\n`;
      analysis += `📝 Total Kalimat: ${sentences.length}\n`;
      analysis += `📝 Rata-rata Kata per Kalimat: ${avgWordsPerSentence}\n\n`;
      
      if (parseFloat(avgWordsPerSentence) > 20) {
        analysis += `⚠️ Kalimat rata-rata terlalu panjang (>20 kata).\n`;
        analysis += `💡 Rekomendasi: Bagi kalimat panjang menjadi kalimat lebih pendek.\n\n`;
      } else {
        analysis += `✅ Rata-rata kalimat baik.\n\n`;
      }
      
      if (longSentences.length > 0) {
        analysis += `⚠️ Kalimat panjang ditemukan (${longSentences.length} kalimat):\n`;
        longSentences.slice(0, 3).forEach((s, i) => {
          const wordCount = s.split(/\s+/).length;
          analysis += `   ${i+1}. "${s.trim()}..." (${wordCount} kata)\n`;
        });
        analysis += `\n💡 Rekomendasi: Potong kalimat-kalimat tersebut.\n\n`;
      }
      
      if (passiveVoice.length > 5) {
        analysis += `⚠️ Terlalu banyak penggunaan kalimat pasif (${passiveVoice.length} kata).\n`;
        analysis += `💡 Rekomendasi: Gunakan lebih banyak kalimat aktif.\n\n`;
      } else {
        analysis += `✅ Penggunaan kalimat pasif baik.\n\n`;
      }
      
      analysis += `\n💡 Tips:\n`;
      analysis += `• Kalimat ideal: 15-20 kata\n`;
      analysis += `• Gunakan variasi panjang kalimat\n`;
      analysis += `• Prioritaskan kalimat aktif\n`;
      
      setResult(analysis);
      setShowResult(true);
      setLoading(false);
    }, 1500);
  };

  // Simulasi Paraphraser
  const handleParaphrase = () => {
    if (!text.trim()) return alert('Tulis teks terlebih dahulu!');
    setLoading(true);
    setActiveTool('paraphraser');
    
    setTimeout(() => {
      // Simulasi parafrase sederhana
      const paraphrases = [
        'Tulisan ini telah disusun ulang dengan gaya yang lebih bervariasi.',
        'Konten berikut merupakan hasil parafrase dari teks asli.',
        'Paragraf ini telah direvisi menggunakan kata-kata yang berbeda.',
        'Teks yang disajikan adalah versi parafrase dari tulisan asli.'
      ];
      
      const randomPhrase = paraphrases[Math.floor(Math.random() * paraphrases.length)];
      
      const words = text.split(/\s+/);
      const paraphrased = words.map((word, i) => {
        if (i % 5 === 0 && word.length > 4) {
          return word + (i % 10 === 0 ? ' - ' : '');
        }
        return word;
      }).join(' ');
      
      setResult(`🔄 Parafrase selesai!\n\n📝 Teks Asli:\n${text}\n\n📝 Teks Parafrase:\n${paraphrased}\n\n💡 ${randomPhrase}\n\n⚠️ Catatan: Hasil parafrase perlu dicek kembali untuk memastikan makna tidak berubah.`);
      setShowResult(true);
      setLoading(false);
    }, 1800);
  };

  // Simulasi AI Writing Assistant
  const handleAIAssistant = () => {
    if (!text.trim()) return alert('Tulis teks terlebih dahulu!');
    setLoading(true);
    setActiveTool('ai');
    
    setTimeout(() => {
      const wordCount = text.split(/\s+/).length;
      const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
      
      let suggestion = `🤖 AI Writing Assistant\n\n`;
      suggestion += `📝 Analisis Teks:\n`;
      suggestion += `• Total kata: ${wordCount}\n`;
      suggestion += `• Total kalimat: ${sentences.length}\n`;
      suggestion += `• Rata-rata kata per kalimat: ${(wordCount / sentences.length).toFixed(1)}\n\n`;
      
      suggestion += `💡 Saran Penulisan:\n`;
      if (wordCount < 50) {
        suggestion += `• Tambahkan lebih banyak detail untuk memperdalam konten.\n`;
      }
      if (sentences.length < 3) {
        suggestion += `• Bagi ide menjadi beberapa paragraf.\n`;
      }
      suggestion += `• Gunakan transisi yang jelas antar paragraf.\n`;
      suggestion += `• Fokus pada satu ide utama per paragraf.\n\n`;
      
      suggestion += `📝 Draft Ulang (Contoh):\n`;
      const firstSentence = sentences[0] || text.substring(0, 100);
      suggestion += `"${firstSentence.trim()}. ${firstSentence.trim() ? 'Tulisan ini dapat dikembangkan lebih lanjut untuk memberikan pemahaman yang lebih mendalam.' : ''}"\n\n`;
      
      suggestion += `🔧 Rekomendasi:\n`;
      suggestion += `1. Mulai dengan pernyataan yang kuat\n`;
      suggestion += `2. Sertakan data atau contoh nyata\n`;
      suggestion += `3. Akhiri dengan kesimpulan yang jelas\n`;
      suggestion += `4. Revisi untuk kejelasan dan konsistensi\n`;
      
      setResult(suggestion);
      setShowResult(true);
      setLoading(false);
    }, 2000);
  };

  const handleApplyResult = () => {
    if (result) {
      // Ambil teks setelah "Sesudah:" atau "Teks Parafrase:"
      const lines = result.split('\n');
      let newText = '';
      let found = false;
      
      for (const line of lines) {
        if (line.includes('Sesudah:') || line.includes('Teks Parafrase:')) {
          found = true;
          continue;
        }
        if (found && line.trim() && !line.includes('💡') && !line.includes('⚠️') && !line.includes('✅')) {
          newText += line.trim() + ' ';
        }
      }
      
      if (newText.trim()) {
        onApply(newText.trim());
        setShowResult(false);
        setResult('');
        alert('Teks berhasil diperbarui!');
      } else {
        alert('Tidak ada teks untuk diterapkan.');
      }
    }
  };

  const closeResult = () => {
    setShowResult(false);
    setResult('');
    setActiveTool(null);
  };

  return (
    <div className="space-y-3 border border-gray-200 rounded-lg p-4 bg-gray-50">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-gray-700 mr-2">✏️ Tools Editing:</span>
        
        <button
          onClick={handleGrammarCheck}
          disabled={loading}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
            activeTool === 'grammar' && loading ? 'bg-gray-400 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'
          }`}
        >
          {activeTool === 'grammar' && loading ? '⏳' : '📝'} Grammar Check
        </button>
        
        <button
          onClick={handleReadabilityCheck}
          disabled={loading}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
            activeTool === 'readability' && loading ? 'bg-gray-400 text-white' : 'bg-green-600 hover:bg-green-700 text-white'
          }`}
        >
          {activeTool === 'readability' && loading ? '⏳' : '📖'} Readability
        </button>
        
        <button
          onClick={handleParaphrase}
          disabled={loading}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
            activeTool === 'paraphraser' && loading ? 'bg-gray-400 text-white' : 'bg-purple-600 hover:bg-purple-700 text-white'
          }`}
        >
          {activeTool === 'paraphraser' && loading ? '⏳' : '🔄'} Paraphraser
        </button>
        
        <button
          onClick={handleAIAssistant}
          disabled={loading}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
            activeTool === 'ai' && loading ? 'bg-gray-400 text-white' : 'bg-orange-600 hover:bg-orange-700 text-white'
          }`}
        >
          {activeTool === 'ai' && loading ? '⏳' : '🤖'} AI Assistant
        </button>
        
        {loading && (
          <span className="text-xs text-gray-500 ml-2">Menganalisis...</span>
        )}
      </div>
      
      {showResult && result && (
        <div className="mt-3 border border-gray-300 rounded-lg bg-white p-4">
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-bold text-gray-600">Hasil Analisis</span>
            <div className="flex gap-2">
              <button
                onClick={handleApplyResult}
                className="text-xs bg-[#1d4e89] text-white px-3 py-1 rounded hover:bg-[#153a66]"
              >
                Terapkan
              </button>
              <button
                onClick={closeResult}
                className="text-xs text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
          </div>
          <pre className="text-xs whitespace-pre-wrap bg-gray-50 p-3 rounded border border-gray-200 max-h-60 overflow-y-auto">
            {result}
          </pre>
        </div>
      )}
    </div>
  );
}