# ==============================================================================
# La Porteuse — Serveur LAN Cross-Platform ZERO-ADMIN (TcpListener 0.0.0.0:8765)
# HTTP + WebSocket RFC 6455 natif — Fonctionne SANS droits Administrateur !
# ==============================================================================
param(
    [int]$Port = 8765
)

$ErrorActionPreference = "Continue"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if ([string]::IsNullOrEmpty($RootDir)) { $RootDir = Get-Location }

$csharp = @"
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

public class LpTPlayer {
    public string id;
    public string name;
    public string device = "pc";
    public string roomCode;
    public NetworkStream stream;
    public TcpClient client;
    public double x, y, z, yaw, pitch, speed;
    public bool crouch, reloading, grappling, alive = true;
    public int wpn = 0, hp = 100, maxHp = 100, kills = 0, deaths = 0;
    public double[] gp = null;
    public SemaphoreSlim sendLock = new SemaphoreSlim(1, 1);
}

public class LpTRoom {
    public string code;
    public string name;
    public string hostId;
    public bool pvp = true;
    public int round = 1;
    public DateTime roundEnd = DateTime.UtcNow.AddSeconds(60);
    public DateTime lastRoundBroadcast = DateTime.MinValue;
    public ConcurrentDictionary<string, LpTPlayer> players = new ConcurrentDictionary<string, LpTPlayer>();
}

public class LpTcpLanServer {
    private readonly string _root;
    private readonly int _port;
    private TcpListener _listener;
    private readonly ConcurrentDictionary<string, LpTRoom> _rooms = new ConcurrentDictionary<string, LpTRoom>();
    private readonly ConcurrentDictionary<string, LpTPlayer> _players = new ConcurrentDictionary<string, LpTPlayer>();
    private readonly JavaScriptSerializer _json = new JavaScriptSerializer() { MaxJsonLength = 4 * 1024 * 1024 };
    private readonly Random _rng = new Random();
    private readonly CancellationTokenSource _cts = new CancellationTokenSource();
    private int _idSeq = 0;

    public LpTcpLanServer(string root, int port) {
        _root = Path.GetFullPath(root);
        _port = port;
    }

    public static string GetLanIp() {
        try {
            foreach (var ni in NetworkInterface.GetAllNetworkInterfaces()) {
                if (ni.OperationalStatus != OperationalStatus.Up) continue;
                if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
                foreach (var ua in ni.GetIPProperties().UnicastAddresses) {
                    if (ua.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(ua.Address)) {
                        var s = ua.Address.ToString();
                        if (!s.StartsWith("169.254.")) return s;
                    }
                }
            }
        } catch {}
        return "127.0.0.1";
    }

    private string GenCode() {
        const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        for (int tries = 0; tries < 50; tries++) {
            var sb = new StringBuilder(4);
            for (int i = 0; i < 4; i++) sb.Append(chars[_rng.Next(chars.Length)]);
            string code = sb.ToString();
            if (!_rooms.ContainsKey(code)) return code;
        }
        return _rng.Next(1000, 9999).ToString();
    }

    public void Start() {
        _listener = new TcpListener(IPAddress.Any, _port);
        _listener.Start();
        string ip = GetLanIp();
        Console.WriteLine("============================================================");
        Console.WriteLine("  LA PORTEUSE - SERVEUR LAN ZERO-ADMIN (0.0.0.0:" + _port + ")");
        Console.WriteLine("  PC local : http://127.0.0.1:" + _port + "/LaPorteuse.html");
        Console.WriteLine("  Wi-Fi / Mobile : http://" + ip + ":" + _port + "/LaPorteuse.html");
        Console.WriteLine("  WebSocket : ws://" + ip + ":" + _port + "/ws");
        Console.WriteLine("============================================================");

        var _snap = Task.Run(() => SnapshotLoop(_cts.Token));

        while (!_cts.IsCancellationRequested) {
            try {
                TcpClient client = _listener.AcceptTcpClient();
                client.NoDelay = true;
                var _h = Task.Run(() => HandleClient(client));
            } catch {
                if (_cts.IsCancellationRequested) break;
            }
        }
    }

    public void Stop() {
        _cts.Cancel();
        try { _listener.Stop(); } catch {}
    }

    private void HandleClient(TcpClient client) {
        NetworkStream stream = null;
        try {
            stream = client.GetStream();
            stream.ReadTimeout = 15000;
            var headerBytes = ReadHttpHeader(stream);
            if (headerBytes == null || headerBytes.Length == 0) { client.Close(); return; }
            string reqStr = Encoding.ASCII.GetString(headerBytes);
            string[] lines = reqStr.Split(new[] { "\r\n" }, StringSplitOptions.RemoveEmptyEntries);
            if (lines.Length == 0) { client.Close(); return; }

            string[] parts = lines[0].Split(' ');
            if (parts.Length < 2) { client.Close(); return; }
            string method = parts[0].ToUpperInvariant();
            string rawPath = parts[1].Split('?')[0];
            string path = Uri.UnescapeDataString(rawPath);

            var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            for (int i = 1; i < lines.Length; i++) {
                int colon = lines[i].IndexOf(':');
                if (colon > 0) headers[lines[i].Substring(0, colon).Trim()] = lines[i].Substring(colon + 1).Trim();
            }

            if (method == "OPTIONS") {
                WriteHttpHeaders(stream, "204 No Content", "text/plain", 0, null);
                client.Close();
                return;
            }

            // Upgrade WebSocket RFC 6455
            string wsKey;
            if (path == "/ws" && headers.TryGetValue("Sec-WebSocket-Key", out wsKey)) {
                stream.ReadTimeout = Timeout.Infinite;
                string accept = Convert.ToBase64String(SHA1.Create().ComputeHash(Encoding.ASCII.GetBytes(wsKey + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")));
                string resp = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n";
                byte[] rb = Encoding.ASCII.GetBytes(resp);
                stream.Write(rb, 0, rb.Length);
                HandleWebSocket(client, stream);
                return;
            }

            // API info
            if (path == "/api/info") {
                string ip = GetLanIp();
                byte[] data = Encoding.UTF8.GetBytes(_json.Serialize(new {
                    ok = true, ip = ip, port = _port,
                    wsUrl = "ws://" + ip + ":" + _port + "/ws",
                    rooms = _rooms.Count, players = _players.Count
                }));
                WriteHttpHeaders(stream, "200 OK", "application/json; charset=utf-8", data.Length, null);
                if (method != "HEAD") stream.Write(data, 0, data.Length);
                client.Close();
                return;
            }

            // API rooms
            if (path == "/api/rooms") {
                var list = _rooms.Values.Select(r => new {
                    code = r.code, name = r.name, pvp = r.pvp, hostId = r.hostId, count = r.players.Count,
                    players = r.players.Values.Select(p => new { id = p.id, name = p.name, device = p.device }).ToList()
                }).ToList();
                byte[] data = Encoding.UTF8.GetBytes(_json.Serialize(new { ok = true, rooms = list }));
                WriteHttpHeaders(stream, "200 OK", "application/json; charset=utf-8", data.Length, null);
                if (method != "HEAD") stream.Write(data, 0, data.Length);
                client.Close();
                return;
            }

            // Static files
            string rel = path.TrimStart('/');
            if (string.IsNullOrEmpty(rel)) rel = "LaPorteuse.html";
            string full = Path.GetFullPath(Path.Combine(_root, rel.Replace('/', Path.DirectorySeparatorChar)));
            if (!full.StartsWith(_root, StringComparison.OrdinalIgnoreCase) || !File.Exists(full)) {
                byte[] nf = Encoding.UTF8.GetBytes("Not found");
                WriteHttpHeaders(stream, "404 Not Found", "text/plain", nf.Length, null);
                if (method != "HEAD") stream.Write(nf, 0, nf.Length);
                client.Close();
                return;
            }

            var fi = new FileInfo(full);
            string ext = fi.Extension.ToLowerInvariant();
            string mime = "application/octet-stream";
            if (ext == ".html") mime = "text/html; charset=utf-8";
            else if (ext == ".js") mime = "application/javascript; charset=utf-8";
            else if (ext == ".css") mime = "text/css; charset=utf-8";
            else if (ext == ".png") mime = "image/png";
            else if (ext == ".jpg" || ext == ".jpeg") mime = "image/jpeg";
            else if (ext == ".webp") mime = "image/webp";
            else if (ext == ".svg") mime = "image/svg+xml";
            else if (ext == ".glb") mime = "model/gltf-binary";
            else if (ext == ".json") mime = "application/json; charset=utf-8";

            string etag = "\"" + fi.Length + "-" + fi.LastWriteTimeUtc.Ticks + "\"";
            string inm;
            if (headers.TryGetValue("If-None-Match", out inm) && inm == etag) {
                WriteHttpHeaders(stream, "304 Not Modified", mime, 0, etag);
                client.Close();
                return;
            }

            WriteHttpHeaders(stream, "200 OK", mime, fi.Length, etag);
            if (method != "HEAD") {
                using (var fs = File.OpenRead(full)) {
                    byte[] buf = new byte[65536];
                    int read;
                    while ((read = fs.Read(buf, 0, buf.Length)) > 0) {
                        stream.Write(buf, 0, read);
                    }
                }
            }
            client.Close();
        } catch {
            try { client.Close(); } catch {}
        }
    }

    private byte[] ReadHttpHeader(NetworkStream s) {
        using (var ms = new MemoryStream()) {
            byte[] b = new byte[1];
            int match = 0;
            while (ms.Length < 16384) {
                int r = s.Read(b, 0, 1);
                if (r <= 0) return null;
                ms.WriteByte(b[0]);
                if ((match == 0 || match == 2) && b[0] == 13) match++;
                else if ((match == 1 || match == 3) && b[0] == 10) match++;
                else match = b[0] == 13 ? 1 : 0;
                if (match == 4) return ms.ToArray();
            }
            return null;
        }
    }

    private void WriteHttpHeaders(NetworkStream s, string status, string mime, long len, string etag) {
        var sb = new StringBuilder();
        sb.Append("HTTP/1.1 ").Append(status).Append("\r\n");
        sb.Append("Access-Control-Allow-Origin: *\r\n");
        sb.Append("Access-Control-Allow-Methods: GET, HEAD, OPTIONS\r\n");
        sb.Append("Content-Type: ").Append(mime).Append("\r\n");
        sb.Append("Content-Length: ").Append(len).Append("\r\n");
        if (etag != null) {
            sb.Append("ETag: ").Append(etag).Append("\r\n");
            sb.Append("Cache-Control: ").Append(mime == "model/gltf-binary" ? "public, max-age=86400" : "no-cache").Append("\r\n");
        }
        sb.Append("Connection: close\r\n\r\n");
        byte[] b = Encoding.ASCII.GetBytes(sb.ToString());
        s.Write(b, 0, b.Length);
    }

    private byte[] ReadExact(NetworkStream s, int count) {
        byte[] buf = new byte[count];
        int off = 0;
        while (off < count) {
            int r = s.Read(buf, off, count - off);
            if (r <= 0) return null;
            off += r;
        }
        return buf;
    }

    private void HandleWebSocket(TcpClient client, NetworkStream stream) {
        string pid = "p" + Interlocked.Increment(ref _idSeq);
        var player = new LpTPlayer { id = pid, name = "Joueur " + _idSeq, device = "pc", stream = stream, client = client };
        _players[pid] = player;

        Send(player, new { t = "welcome", id = pid, ip = GetLanIp(), port = _port });

        try {
            while (!_cts.IsCancellationRequested && client.Connected) {
                byte[] h = ReadExact(stream, 2);
                if (h == null) break;
                int op = h[0] & 0x0F;
                if (op == 8) break; // Close
                bool masked = (h[1] & 0x80) != 0;
                long len = h[1] & 0x7F;
                if (len == 126) {
                    byte[] e = ReadExact(stream, 2); if (e == null) break;
                    len = (e[0] << 8) | e[1];
                } else if (len == 127) {
                    byte[] e = ReadExact(stream, 8); if (e == null) break;
                    len = 0;
                    for (int i = 0; i < 8; i++) len = (len << 8) | e[i];
                }
                if (len > 1024 * 1024) break;
                byte[] mask = masked ? ReadExact(stream, 4) : null;
                byte[] payload = len > 0 ? ReadExact(stream, (int)len) : new byte[0];
                if (payload == null) break;
                if (masked && mask != null) {
                    for (int i = 0; i < payload.Length; i++) payload[i] ^= mask[i & 3];
                }
                if (op == 9) { SendFrame(player, 0x8A, payload); continue; } // Ping -> Pong
                if (op == 1) {
                    ProcessMessage(player, Encoding.UTF8.GetString(payload));
                }
            }
        } catch {}
        finally {
            LeaveRoom(player);
            LpTPlayer _;
            _players.TryRemove(pid, out _);
            try { client.Close(); } catch {}
        }
    }

    private void SendFrame(LpTPlayer p, byte firstByte, byte[] payload) {
        if (p == null || p.client == null || !p.client.Connected) return;
        p.sendLock.Wait();
        try {
            int len = payload.Length;
            MemoryStream ms = new MemoryStream(len + 10);
            ms.WriteByte(firstByte);
            if (len < 126) ms.WriteByte((byte)len);
            else if (len < 65536) {
                ms.WriteByte(126);
                ms.WriteByte((byte)((len >> 8) & 0xFF));
                ms.WriteByte((byte)(len & 0xFF));
            } else {
                ms.WriteByte(127);
                for (int i = 7; i >= 0; i--) ms.WriteByte((byte)((((long)len) >> (i * 8)) & 0xFF));
            }
            if (len > 0) ms.Write(payload, 0, len);
            byte[] frame = ms.ToArray();
            p.stream.Write(frame, 0, frame.Length);
        } catch {}
        finally { p.sendLock.Release(); }
    }

    private void Send(LpTPlayer p, object obj) {
        SendFrame(p, 0x81, Encoding.UTF8.GetBytes(_json.Serialize(obj)));
    }

    private void BroadcastRoom(LpTRoom r, object obj, string excludeId) {
        byte[] data = Encoding.UTF8.GetBytes(_json.Serialize(obj));
        foreach (var pl in r.players.Values) {
            if (excludeId != null && pl.id == excludeId) continue;
            SendFrame(pl, 0x81, data);
        }
    }

    private void BroadcastRoomState(string code) {
        if (string.IsNullOrEmpty(code)) return;
        LpTRoom r;
        if (!_rooms.TryGetValue(code, out r)) return;
        BroadcastRoom(r, new {
            t = "room_state", code = r.code, name = r.name, hostId = r.hostId, pvp = r.pvp,
            players = r.players.Values.Select(x => new {
                id = x.id, name = x.name, device = x.device,
                hp = x.hp, maxHp = x.maxHp, alive = x.alive,
                kills = x.kills, deaths = x.deaths, wpn = x.wpn
            }).ToList()
        }, null);
    }

    private void LeaveRoom(LpTPlayer p) {
        if (string.IsNullOrEmpty(p.roomCode)) return;
        string code = p.roomCode;
        p.roomCode = null;
        LpTRoom r;
        if (_rooms.TryGetValue(code, out r)) {
            LpTPlayer _;
            r.players.TryRemove(p.id, out _);
            BroadcastRoom(r, new { t = "player_left", id = p.id, name = p.name }, null);
            if (r.players.Count == 0) { LpTRoom _r; _rooms.TryRemove(code, out _r); }
            else {
                if (r.hostId == p.id) r.hostId = r.players.Keys.FirstOrDefault();
                BroadcastRoomState(code);
            }
        }
    }

    private void ProcessMessage(LpTPlayer p, string raw) {
        Dictionary<string, object> m;
        try { m = _json.Deserialize<Dictionary<string, object>>(raw); }
        catch { return; }
        if (m == null || !m.ContainsKey("t")) return;
        string t = Convert.ToString(m["t"]);

        if (t == "ping") { Send(p, new { t = "pong", ts = m.ContainsKey("ts") ? m["ts"] : 0 }); return; }
        if (t == "hello") {
            if (m.ContainsKey("name")) { var n = Convert.ToString(m["name"]).Trim(); if (n.Length > 0) p.name = n.Length > 18 ? n.Substring(0, 18) : n; }
            if (m.ContainsKey("device")) { var d = Convert.ToString(m["device"]).ToLowerInvariant(); if (d == "pc" || d == "phone" || d == "tablet") p.device = d; }
            BroadcastRoomState(p.roomCode);
            return;
        }
        if (t == "list_rooms") {
            Send(p, new { t = "rooms", rooms = _rooms.Values.Select(r => new { code = r.code, name = r.name, pvp = r.pvp, count = r.players.Count }).ToList() });
            return;
        }
        if (t == "create_room") {
            LeaveRoom(p);
            string code = GenCode();
            var r = new LpTRoom { code = code, name = m.ContainsKey("name") ? Convert.ToString(m["name"]) : ("Partie de " + p.name), hostId = p.id, pvp = !m.ContainsKey("pvp") || Convert.ToBoolean(m["pvp"]) };
            r.players[p.id] = p; _rooms[code] = r; p.roomCode = code; p.hp = 100; p.alive = true; p.kills = 0; p.deaths = 0;
            BroadcastRoomState(code);
            return;
        }
        if (t == "join_room") {
            string code = m.ContainsKey("code") ? Convert.ToString(m["code"]).Trim().ToUpperInvariant() : "";
            LpTRoom r;
            if (!_rooms.TryGetValue(code, out r)) { Send(p, new { t = "error", msg = "Partie introuvable : " + code }); return; }
            LeaveRoom(p); r.players[p.id] = p; p.roomCode = code; p.hp = 100; p.alive = true; p.kills = 0; p.deaths = 0;
            BroadcastRoomState(code);
            return;
        }
        if (t == "leave_room") { LeaveRoom(p); Send(p, new { t = "left" }); return; }

        if (string.IsNullOrEmpty(p.roomCode)) return;
        LpTRoom cr;
        if (!_rooms.TryGetValue(p.roomCode, out cr)) return;

        if (t == "set_pvp" && cr.hostId == p.id) { cr.pvp = Convert.ToBoolean(m["pvp"]); BroadcastRoomState(cr.code); }
        else if (t == "start_game" && cr.hostId == p.id) {
            cr.round = 1;
            cr.roundEnd = DateTime.UtcNow.AddSeconds(60);
            foreach (var pl in cr.players.Values) { pl.hp = pl.maxHp; pl.alive = true; pl.kills = 0; pl.deaths = 0; }
            BroadcastRoom(cr, new { t = "game_start", code = cr.code, pvp = cr.pvp, round = cr.round, timeLeft = 60 }, null);
            BroadcastRoomState(cr.code);
        }
        else if (t == "state") {
            p.x = GetD(m, "x", p.x); p.y = GetD(m, "y", p.y); p.z = GetD(m, "z", p.z);
            p.yaw = GetD(m, "yaw", p.yaw); p.pitch = GetD(m, "pitch", p.pitch); p.speed = GetD(m, "speed", 0);
            p.wpn = (int)GetD(m, "wpn", p.wpn);
            p.crouch = m.ContainsKey("crouch") && Convert.ToBoolean(m["crouch"]);
            p.reloading = m.ContainsKey("reloading") && Convert.ToBoolean(m["reloading"]);
            p.grappling = m.ContainsKey("grappling") && Convert.ToBoolean(m["grappling"]);
            // Relais IMMEDIAT (ultra-faible latence LAN, ~1-10 ms !) aux autres joueurs de la room
            if (cr.players.Count >= 2) {
                BroadcastRoom(cr, new {
                    t = "pstate", id = p.id, name = p.name, device = p.device,
                    x = Math.Round(p.x, 3), y = Math.Round(p.y, 3), z = Math.Round(p.z, 3),
                    yaw = Math.Round(p.yaw, 3), pitch = Math.Round(p.pitch, 3),
                    speed = Math.Round(p.speed, 2), wpn = p.wpn, hp = p.hp,
                    kills = p.kills, deaths = p.deaths,
                    crouch = p.crouch, reloading = p.reloading, grappling = p.grappling, alive = p.alive
                }, p.id);
            }
        } else if (t == "fire") {
            BroadcastRoom(cr, new { t = "player_fire", id = p.id, wpn = (int)GetD(m, "wpn", p.wpn), ox = GetD(m, "ox", p.x), oy = GetD(m, "oy", p.y + 1.3), oz = GetD(m, "oz", p.z), dx = GetD(m, "dx", 0), dy = GetD(m, "dy", 0), dz = GetD(m, "dz", -1), charge = GetD(m, "charge", 0) }, p.id);
        } else if (t == "destr") {
            BroadcastRoom(cr, new { t = "player_destr", id = p.id, ox = GetD(m, "ox", p.x), oy = GetD(m, "oy", p.y + 1.3), oz = GetD(m, "oz", p.z), dx = GetD(m, "dx", 0), dy = GetD(m, "dy", 0), dz = GetD(m, "dz", -1), wpn = (int)GetD(m, "wpn", p.wpn), charge = GetD(m, "charge", 0) }, p.id);
        } else if (t == "hit" && cr.pvp) {
            string tid = m.ContainsKey("targetId") ? Convert.ToString(m["targetId"]) : "";
            LpTPlayer target;
            if (!cr.players.TryGetValue(tid, out target) || !target.alive || target.id == p.id) return;
            int dmg = (int)Math.Max(1, Math.Min(400, GetD(m, "dmg", 25)));
            bool hs = m.ContainsKey("hs") && Convert.ToBoolean(m["hs"]);
            target.hp = Math.Max(0, target.hp - dmg);
            BroadcastRoom(cr, new { t = "player_hit", fromId = p.id, targetId = target.id, dmg = dmg, hs = hs, hp = target.hp, fx = p.x, fz = p.z }, null);
            if (target.hp <= 0) {
                target.alive = false; target.deaths++; p.kills++;
                BroadcastRoom(cr, new { t = "player_kill", killerId = p.id, killerName = p.name, victimId = target.id, victimName = target.name, hs = hs }, null);
                BroadcastRoomState(cr.code);
                var tr = target; var rr = cr;
                var _rt = Task.Run(async () => {
                    await Task.Delay(2600);
                    tr.hp = tr.maxHp; tr.alive = true;
                    BroadcastRoom(rr, new { t = "player_respawn", id = tr.id, hp = tr.hp }, null);
                    BroadcastRoomState(rr.code);
                });
            }
        }
    }

    private async Task SnapshotLoop(CancellationToken ct) {
        while (!ct.IsCancellationRequested) {
            try {
                await Task.Delay(16, ct); // 60 Hz ultra-fluide
                var now = DateTime.UtcNow;
                foreach (var r in _rooms.Values) {
                    // Synchronisation autoritative des manches de 60s
                    double rem = (r.roundEnd - now).TotalSeconds;
                    if (rem <= 0) {
                        r.round++;
                        r.roundEnd = now.AddSeconds(60);
                        r.lastRoundBroadcast = now;
                        foreach (var pl in r.players.Values) { pl.hp = pl.maxHp; pl.alive = true; }
                        BroadcastRoom(r, new { t = "round_reset", round = r.round, timeLeft = 60 }, null);
                        BroadcastRoomState(r.code);
                    } else if ((now - r.lastRoundBroadcast).TotalSeconds >= 1.0) {
                        r.lastRoundBroadcast = now;
                        BroadcastRoom(r, new { t = "round_sync", round = r.round, timeLeft = (int)Math.Ceiling(rem) }, null);
                    }

                    if (r.players.Count < 2) continue;
                    BroadcastRoom(r, new {
                        t = "snapshot",
                        players = r.players.Values.Select(x => new {
                            id = x.id, name = x.name, device = x.device,
                            x = Math.Round(x.x, 3), y = Math.Round(x.y, 3), z = Math.Round(x.z, 3),
                            yaw = Math.Round(x.yaw, 3), pitch = Math.Round(x.pitch, 3),
                            speed = Math.Round(x.speed, 2), wpn = x.wpn, hp = x.hp,
                            kills = x.kills, deaths = x.deaths,
                            crouch = x.crouch, reloading = x.reloading, grappling = x.grappling, alive = x.alive
                        }).ToList()
                    }, null);
                }
            } catch {}
        }
    }

    private static double GetD(Dictionary<string, object> m, string k, double def) {
        if (!m.ContainsKey(k) || m[k] == null) return def;
        try { return Convert.ToDouble(m[k]); } catch { return def; }
    }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies "System.Web.Extensions"
$server = New-Object LpTcpLanServer($RootDir, $Port)
try {
    $server.Start()
} finally {
    $server.Stop()
}
