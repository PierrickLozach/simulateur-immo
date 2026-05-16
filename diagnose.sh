#!/bin/bash
echo '=== Container Status ==='
/var/packages/ContainerManager/target/tool/helper container ls -a 2>/dev/null || echo 'Cannot list containers'

echo -e '\n=== Port listeners ==='
netstat -tlnp 2>/dev/null | grep -E '301[0-2]|5432'

echo -e '\n=== Test internal connectivity ==='
curl -sS --connect-timeout 2 http://localhost:3010 2>&1 | head -3
curl -sS --connect-timeout 2 http://localhost:3011/api/v1/public/config 2>&1 | head -3

echo -e '\n=== Check volumes ==='
ls -la /volume1/docker/simulateur-immo/
