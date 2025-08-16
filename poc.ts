// poc.ts - File Watcher Proof of Concept

import { z } from "zod"
import fs from "fs"
import path from "path"

// Simplified Bus implementation for POC
namespace Bus {
  type Subscription = (event: any) => void
  const subscriptions = new Map<string, Subscription[]>()

  export type EventDefinition = ReturnType<typeof event>

  export function event<Type extends string, Properties extends z.ZodType>(
    type: Type, 
    properties: Properties
  ) {
    return {
      type,
      properties,
    }
  }

  export async function publish<Definition extends EventDefinition>(
    def: Definition,
    properties: z.output<Definition["properties"]>,
  ) {
    const payload = {
      type: def.type,
      properties,
    }
    
    console.log(`[BUS] Publishing event: ${def.type}`)
    
    // Send to specific subscribers
    const specificSubs = subscriptions.get(def.type) || []
    // Send to universal subscribers
    const universalSubs = subscriptions.get("*") || []
    
    const allSubs = [...specificSubs, ...universalSubs]
    
    for (const sub of allSubs) {
      try {
        await sub(payload)
      } catch (error) {
        console.error(`[BUS] Error in subscription:`, error)
      }
    }
  }

  export function subscribe<Definition extends EventDefinition>(
    def: Definition,
    callback: (event: { 
      type: Definition["type"]
      properties: z.infer<Definition["properties"]> 
    }) => void,
  ) {
    console.log(`[BUS] Subscribing to: ${def.type}`)
    
    const subs = subscriptions.get(def.type) || []
    subs.push(callback)
    subscriptions.set(def.type, subs)

    // Return unsubscribe function
    return () => {
      const subs = subscriptions.get(def.type)
      if (subs) {
        const index = subs.indexOf(callback)
        if (index > -1) {
          subs.splice(index, 1)
        }
      }
    }
  }

  export function subscribeAll(callback: (event: any) => void) {
    console.log(`[BUS] Subscribing to all events`)
    
    const subs = subscriptions.get("*") || []
    subs.push(callback)
    subscriptions.set("*", subs)

    return () => {
      const subs = subscriptions.get("*")
      if (subs) {
        const index = subs.indexOf(callback)
        if (index > -1) {
          subs.splice(index, 1)
        }
      }
    }
  }
}

// File Watcher implementation
namespace FileWatcher {
  // Define the event structure
  export const Event = {
    Updated: Bus.event(
      "file.watcher.updated",
      z.object({
        file: z.string(),
        event: z.union([z.literal("rename"), z.literal("change")]),
        timestamp: z.number(),
        fullPath: z.string(),
      }),
    ),
  }

  let watcher: fs.FSWatcher | null = null

  export function start(watchPath: string = "./") {
    if (watcher) {
      console.log("[FileWatcher] Already watching, stopping previous watcher")
      stop()
    }

    console.log(`[FileWatcher] Starting to watch: ${path.resolve(watchPath)}`)
    
    try {
      watcher = fs.watch(watchPath, { recursive: true }, (eventType, filename) => {
        if (!filename) return

        const fullPath = path.resolve(watchPath, filename)
        
        console.log(`[FileWatcher] Detected ${eventType} on: ${filename}`)
        
        // Publish to BUS
        Bus.publish(Event.Updated, {
          file: filename,
          event: eventType as "rename" | "change",
          timestamp: Date.now(),
          fullPath,
        })
      })

      console.log(`[FileWatcher] Successfully started watching ${watchPath}`)
      
    } catch (error) {
      console.error(`[FileWatcher] Failed to start watching:`, error)
    }
  }

  export function stop() {
    if (watcher) {
      watcher.close()
      watcher = null
      console.log("[FileWatcher] Stopped watching")
    }
  }
}

// Console printer that subscribes to file changes
namespace ConsolePrinter {
  let unsubscribe: (() => void) | null = null

  export function start() {
    console.log("[ConsolePrinter] Starting to listen for file changes...")
    
    // Subscribe to specific file watcher events
    unsubscribe = Bus.subscribe(FileWatcher.Event.Updated, (event) => {
      const { file, event: eventType, timestamp, fullPath } = event.properties
      const time = new Date(timestamp).toLocaleTimeString()
      
      console.log(`🔄 [${time}] File ${eventType.toUpperCase()}: ${file}`)
      console.log(`   📁 Full path: ${fullPath}`)
      console.log(`   ⏰ Timestamp: ${timestamp}`)
      console.log("")
    })
  }

  export function stop() {
    if (unsubscribe) {
      unsubscribe()
      unsubscribe = null
      console.log("[ConsolePrinter] Stopped listening")
    }
  }
}

// Alternative: Subscribe to ALL events
namespace UniversalPrinter {
  let unsubscribe: (() => void) | null = null

  export function start() {
    console.log("[UniversalPrinter] Starting to listen for ALL events...")
    
    unsubscribe = Bus.subscribeAll((event) => {
      console.log(`🌍 [UNIVERSAL] Event received:`, {
        type: event.type,
        properties: event.properties
      })
    })
  }

  export function stop() {
    if (unsubscribe) {
      unsubscribe()
      unsubscribe = null
      console.log("[UniversalPrinter] Stopped listening")
    }
  }
}

// POC Runner
async function runPOC() {
  console.log("🚀 Starting File Watcher POC\n")

  // Start the console printer (subscribes to file events)
  ConsolePrinter.start()
  
  // Optionally start universal printer too
  // UniversalPrinter.start()

  // Start watching the current directory
  FileWatcher.start("./")

  console.log("📝 Try creating, modifying, or deleting files in this directory!")
  console.log("🛑 Press Ctrl+C to stop\n")

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log("\n🛑 Shutting down POC...")
    FileWatcher.stop()
    ConsolePrinter.stop()
    UniversalPrinter.stop()
    process.exit(0)
  })

  // Keep the process alive
  await new Promise(() => {})
}

// For testing, you can also manually trigger some events
async function testManualEvents() {
  console.log("🧪 Testing manual events...")
  
  ConsolePrinter.start()
  
  // Manually publish some test events
  await Bus.publish(FileWatcher.Event.Updated, {
    file: "test-file.txt",
    event: "change",
    timestamp: Date.now(),
    fullPath: "/path/to/test-file.txt",
  })

  await new Promise(resolve => setTimeout(resolve, 100))

  await Bus.publish(FileWatcher.Event.Updated, {
    file: "another-file.js",
    event: "rename",
    timestamp: Date.now(),
    fullPath: "/path/to/another-file.js",
  })
}

// Export for use
export { runPOC, testManualEvents, FileWatcher, ConsolePrinter, Bus }

// Run the POC if this file is executed directly
if (import.meta.main) {
  runPOC().catch(console.error)
}