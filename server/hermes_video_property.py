import asyncio
import json


async def property_knowledge(operation, brief=None):
    payload = {'operation': operation}
    if brief is not None:
        payload['brief'] = brief
    encoded = json.dumps(payload, ensure_ascii=False).encode('utf-8')
    if len(encoded) > 65536:
        raise ValueError('Pilihan rencana iklan terlalu besar.')
    process = await asyncio.create_subprocess_exec(
        '/usr/bin/node', '--env-file=/home/Hades01/developer-sales-os-api/.env',
        '/opt/hermes-dashboard/ad-property-knowledge.cjs',
        stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL,
    )
    try:
        output, _ = await asyncio.wait_for(process.communicate(encoded), timeout=20)
    except (asyncio.TimeoutError, asyncio.CancelledError):
        process.kill()
        await process.wait()
        raise
    try:
        result = json.loads(output)
    except (ValueError, UnicodeDecodeError):
        raise RuntimeError('Sumber knowledge tidak menghasilkan respons valid.')
    if not result.get('ok'):
        raise ValueError(str(result.get('error') or 'Knowledge proyek tidak tersedia.'))
    return result['result']
