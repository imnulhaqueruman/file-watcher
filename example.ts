// example.ts - How to use the File Watcher POC

import { runPOC, testManualEvents, FileWatcher, ConsolePrinter, Bus } from './poc'

// Example 1: Basic usage - watch current directory
async function basicExample() {
  console.log("=== Basic File Watching Example ===\n")
  
  // Start the console printer
  ConsolePrinter.start()
  
  // Start watching current directory
  FileWatcher.start("./")
  
  console.log("Now try:")
  console.log("- echo 'hello' > test.txt")
  console.log("- echo 'world' >> test.txt") 
  console.log("- mv test.txt renamed.txt")
  console.log("- rm renamed.txt")
  console.log("")
}

// Example 2: Watch specific directory
async function watchSpecificDirectory() {
  console.log("=== Watching Specific Directory ===\n")
  
  ConsolePrinter.start()
  
  // Watch a specific directory (create it first if it doesn't exist)
  const watchDir = "./watch-me"
  
  try {
    await import('fs/promises').then(fs => fs.mkdir(watchDir, { recursive: true }))
    FileWatcher.start(watchDir)
    console.log(`Watching directory: ${watchDir}`)
  } catch (error) {
    console.error("Failed to create/watch directory:", error)
  }
}

// Example 3: Custom event handler
async function customEventHandler() {
  console.log("=== Custom Event Handler ===\n")
  
  // Create a custom subscription with specific logic
  const unsubscribe = Bus.subscribe(FileWatcher.Event.Updated, (event) => {
    const { file, event: eventType, timestamp } = event.properties
    
    // Custom logic based on file type or event type
    if (file.endsWith('.txt')) {
      console.log(`📄 Text file ${eventType}: ${file}`)
    } else if (file.endsWith('.js') || file.endsWith('.ts')) {
      console.log(`💻 Code file ${eventType}: ${file}`)
    } else {
      console.log(`📁 Other file ${eventType}: ${file}`)
    }
    
    // You could add more logic here:
    // - Send notifications
    // - Trigger builds
    // - Update databases
    // - etc.
  })
  
  FileWatcher.start("./")
  
  // Return cleanup function
  return () => {
    unsubscribe()
    FileWatcher.stop()
  }
}

// Example 4: Multiple subscribers
async function multipleSubscribers() {
  console.log("=== Multiple Subscribers Example ===\n")
  
  // Subscriber 1: Log all changes
  const unsub1 = Bus.subscribe(FileWatcher.Event.Updated, (event) => {
    console.log(`[Logger] ${event.properties.event}: ${event.properties.file}`)
  })
  
  // Subscriber 2: Count changes
  let changeCount = 0
  const unsub2 = Bus.subscribe(FileWatcher.Event.Updated, (event) => {
    changeCount++
    console.log(`[Counter] Total changes so far: ${changeCount}`)
  })
  
  // Subscriber 3: Filter for specific files
  const unsub3 = Bus.subscribe(FileWatcher.Event.Updated, (event) => {
    if (event.properties.file.includes('important')) {
      console.log(`[Alert] Important file changed: ${event.properties.file}`)
    }
  })
  
  FileWatcher.start("./")
  
  return () => {
    unsub1()
    unsub2()
    unsub3()
    FileWatcher.stop()
  }
}

// Example 5: Testing without actual file changes
async function testWithoutFiles() {
  console.log("=== Testing Without File Changes ===\n")
  
  ConsolePrinter.start()
  
  // Simulate file changes by publishing events manually
  console.log("Simulating file changes...")
  
  await Bus.publish(FileWatcher.Event.Updated, {
    file: "simulated-file.txt",
    event: "change",
    timestamp: Date.now(),
    fullPath: "/fake/path/simulated-file.txt",
  })
  
  await new Promise(resolve => setTimeout(resolve, 500))
  
  await Bus.publish(FileWatcher.Event.Updated, {
    file: "another-sim.js",
    event: "rename",
    timestamp: Date.now(),
    fullPath: "/fake/path/another-sim.js",
  })
  
  console.log("Done simulating!")
}

// Main function to run examples
async function main() {
  const args = process.argv.slice(2)
  const example = args[0] || 'basic'
  
  switch (example) {
    case 'basic':
      await basicExample()
      break
    case 'specific':
      await watchSpecificDirectory()
      break
    case 'custom':
      const cleanup = await customEventHandler()
      // Clean up after 30 seconds
      setTimeout(cleanup, 30000)
      break
    case 'multiple':
      const cleanupMultiple = await multipleSubscribers()
      setTimeout(cleanupMultiple, 30000)
      break
    case 'test':
      await testWithoutFiles()
      return // Exit immediately after test
    case 'full':
      await runPOC()
      break
    default:
      console.log("Available examples:")
      console.log("- basic: Watch current directory")
      console.log("- specific: Watch specific directory")
      console.log("- custom: Custom event handler")
      console.log("- multiple: Multiple subscribers")
      console.log("- test: Test without file changes")
      console.log("- full: Full POC")
      return
  }
  
  // Keep alive for file watching examples
  if (example !== 'test') {
    console.log("\nPress Ctrl+C to stop...")
    process.on('SIGINT', () => {
      console.log("\nStopping...")
      FileWatcher.stop()
      ConsolePrinter.stop()
      process.exit(0)
    })
    
    await new Promise(() => {})
  }
}

if (import.meta.main) {
  main().catch(console.error)
}