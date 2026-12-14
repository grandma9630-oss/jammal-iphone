#!name=Jammal Hybrid (iPhone)
#!desc=On-device Fortnite cosmetics/level/vbucks proxy for Shadowrocket. Open http://jammal.local/ to change settings.
#!author=Jammal + port

[MITM]
hostname = %APPEND% *.epicgames.com, *.epicgames.dev, jammal.local

[Script]
Jammal-Settings = type=http-request,pattern=^http:\/\/jammal\.local.*$,requires-body=0,max-size=0,timeout=10,script-path=https://raw.githubusercontent.com/grandma9630-oss/jammal-iphone/refs/heads/main/jammal.js?v=2,enable=true
Jammal-Hybrid = type=http-response,pattern=^https?:\/\/(.*\.(epicgames\.com|epicgames\.dev)|jammal\.local)\/?.*$,requires-body=1,max-size=-1,timeout=120,script-path=https://raw.githubusercontent.com/grandma9630-oss/jammal-iphone/refs/heads/main/jammal.js?v=2,enable=true
