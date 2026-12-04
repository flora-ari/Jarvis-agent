import * as external_node_os_namespaceObject from 'node:os';



/** Synchronous observations of Main and the OS, never the terminated child process. */ const crashResourceSnapshot = ()=>{
    const result = {};
    const include = (key, value)=>{
        if (Number.isSafeInteger(value) && value >= 0) {
            result[key] = value;
        }
    };
    try {
        const memory = process.memoryUsage();
        include('main_rss_bytes', memory.rss);
        include('main_heap_used_bytes', memory.heapUsed);
    } catch  {
    // A failed snapshot must not interfere with crash delivery or process termination.
    }
    try {
        include('system_free_memory_bytes', (0,external_node_os_namespaceObject.freemem)());
        include('system_total_memory_bytes', (0,external_node_os_namespaceObject.totalmem)());
    } catch  {
    // OS resource information may already be unavailable during shutdown.
    }
    try {
        include('main_uptime_ms', Math.floor(process.uptime() * 1000));
    } catch  {
    // Keep the remaining observations when a source is unavailable.
    }
    return result;
};

;

export { crashResourceSnapshot };
