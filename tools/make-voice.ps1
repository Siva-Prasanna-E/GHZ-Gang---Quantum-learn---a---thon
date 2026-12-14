# Regenerates the walkthrough voiceover (media/voice/*.wav) from the narration lines in js/walkthrough.js
# using the speech voices built into Windows. Run from the project folder:
#   powershell -ExecutionPolicy Bypass -File tools\make-voice.ps1 [-Voice "Microsoft Zira Desktop"] [-Rate 0]
param([string]$Voice = 'Microsoft Zira Desktop', [int]$Rate = 0)
Add-Type -AssemblyName System.Speech
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$src = [IO.File]::ReadAllText((Join-Path $root 'js\walkthrough.js'), [Text.Encoding]::UTF8)
$out = Join-Path $root 'media\voice'
New-Item -ItemType Directory -Force $out | Out-Null
# words the speech engine mispronounces
$say = @{ 'QuantumXplore' = 'Quantum Explore'; 'CNOT' = 'C-not'; 'CNOTs' = 'C-nots'; 'Qiskit' = 'Kiss-kit'; 'QASM' = 'kazm'; 'B B 84' = 'B B eighty four'; 'Bloch' = 'Block'; 'Toffoli' = 'Toffo-lee' }
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SelectVoice($Voice); $synth.Rate = $Rate
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(22050, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$n = 0
foreach ($m in [regex]::Matches($src, "S\('([^']+)',\s*'[^']*',\s*""([^""]+)""\);")) {
  $id = $m.Groups[1].Value; $text = $m.Groups[2].Value
  foreach ($k in ($say.Keys | Sort-Object Length -Descending)) { $text = $text -replace [regex]::Escape($k), $say[$k] }
  $file = Join-Path $out "$id.wav"
  $synth.SetOutputToWaveFile($file, $fmt); $synth.Speak($text); $synth.SetOutputToNull()
  $n++; Write-Host ("{0,-16} {1,6:N0} KB" -f $id, ((Get-Item $file).Length / 1KB))
}
$synth.Dispose()
Write-Host "Generated $n voice files in $out"
