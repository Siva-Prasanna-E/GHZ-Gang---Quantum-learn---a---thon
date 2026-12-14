# Adds the missing Duration to a browser-recorded (MediaRecorder) .webm so players show a seek bar.
#   powershell -ExecutionPolicy Bypass -File tools\fix-webm-duration.ps1 -In recording.webm [-Out fixed.webm]
param([Parameter(Mandatory)][string]$In, [string]$Out = $In)
$b = [IO.File]::ReadAllBytes((Resolve-Path $In))
function Find([byte[]]$pat, [int]$from = 0) {
  for ($i = $from; $i -le $b.Length - $pat.Length; $i++) { $ok = $true; for ($j = 0; $j -lt $pat.Length; $j++) { if ($b[$i + $j] -ne $pat[$j]) { $ok = $false; break } }; if ($ok) { return $i } }; return -1 }
function VintLen([byte]$x) { for ($n = 1; $n -le 8; $n++) { if ($x -band (0x80 -shr ($n - 1))) { return $n } }; throw 'bad vint' }
function VintVal([int]$p) { $n = VintLen $b[$p]; $v = [uint64]($b[$p] -band ((0xFF -shr $n))); for ($k = 1; $k -lt $n; $k++) { $v = ($v -shl 8) -bor $b[$p + $k] }; return @($v, $n) }
# 1. Info element (0x1549A966) and whether Duration (0x4489) already exists
$info = Find ([byte[]](0x15, 0x49, 0xA9, 0x66)); if ($info -lt 0) { throw 'No Info element found' }
$sz = VintVal ($info + 4); $infoSize = [int]$sz[0]; $infoHdr = 4 + $sz[1]; $infoEnd = $info + $infoHdr + $infoSize
$dpos = Find ([byte[]](0x44, 0x89)) ($info + $infoHdr); if ($dpos -ge 0 -and $dpos -lt $infoEnd) { Write-Host 'Duration already present'; exit 0 }
# 2. Duration = last Cluster timecode (0xE7 inside cluster 0x1F43B675) + last SimpleBlock offset
$maxMs = 0; $p = 0
while (($p = Find ([byte[]](0x1F, 0x43, 0xB6, 0x75)) $p) -ge 0) {
  $cs = VintVal ($p + 4); $q = $p + 4 + $cs[1]
  if ($b[$q] -eq 0xE7) { $tv = VintVal ($q + 1); $len = [int]$tv[0]; $t = 0; for ($k = 0; $k -lt $len; $k++) { $t = $t * 256 + $b[$q + 1 + $tv[1] + $k] }; if ($t -gt $maxMs) { $maxMs = $t } }
  $p += 4
}
$durMs = [double]($maxMs + 1000)
# 3. rebuild Info with an 8-byte size vint and an appended Duration float64 (ms, default TimecodeScale)
$f = [BitConverter]::GetBytes($durMs); [Array]::Reverse($f)
$durEl = [byte[]](0x44, 0x89, 0x88) + $f
$newSize = [uint64]($infoSize + $durEl.Length)
$sizeBytes = New-Object byte[] 8; $sizeBytes[0] = 0x01; for ($k = 7; $k -ge 1; $k--) { $sizeBytes[$k] = [byte]($newSize -band 0xFF); $newSize = $newSize -shr 8 }
$ms = New-Object IO.MemoryStream
$ms.Write($b, 0, $info + 4); $ms.Write($sizeBytes, 0, 8)
$ms.Write($b, $info + $infoHdr, $infoSize); $ms.Write($durEl, 0, $durEl.Length)
$ms.Write($b, $infoEnd, $b.Length - $infoEnd)
[IO.File]::WriteAllBytes($Out, $ms.ToArray())
Write-Host ("Duration set to {0:N1} s -> {1}" -f ($durMs / 1000), $Out)
