
// This file contains the functions to build the working memory span task
// Note: This code is a direct translation of the original Python code by von der Malsburg.


/**
 * Generates a unique key by combining two values with a comma separator.
 *
 * @param {number|string} i - The first value to include in the key.
 * @param {number|string} j - The second value to include in the key.
 * @returns {string} A string representing the unique key in the format "i,j".
 */
function key(i, j) {
  return `${i},${j}`;
}


/**
 * Computes the Damerau-Levenshtein distance between two strings.
 * The Damerau-Levenshtein distance is a measure of the similarity between two strings,
 * defined as the minimum number of operations (insertions, deletions, substitutions, 
 * and transpositions of two adjacent characters) required to transform one string into the other.
 *
 * @param {string} s1 - The first string to compare.
 * @param {string} s2 - The second string to compare.
 * @returns {number} The Damerau-Levenshtein distance between the two strings.
 */
function damerauLevenshtein(s1, s2) {
  const d = new Map();
  const len1 = s1.length;
  const len2 = s2.length;

  for (let i = -1; i <= len1; i++) d.set(key(i, -1), i + 1);
  for (let j = -1; j <= len2; j++) d.set(key(-1, j), j + 1);

  for (let i = 0; i < len1; i++) {
    for (let j = 0; j < len2; j++) {
      const cost = s1[i] === s2[j] ? 0 : 1;
      const deletion = d.get(key(i - 1, j)) + 1;
      const insertion = d.get(key(i, j - 1)) + 1;
      const substitution = d.get(key(i - 1, j - 1)) + cost;
      d.set(key(i, j), Math.min(deletion, insertion, substitution));

      if (i > 0 && j > 0 && s1[i] === s2[j - 1] && s1[i - 1] === s2[j]) {
        d.set(key(i, j), Math.min(d.get(key(i, j)), d.get(key(i - 2, j - 2)) + cost));
      }
    }
  }

  return d.get(key(len1 - 1, len2 - 1));
}



/**
 * Calculates a score based on the similarity between two sequences of words.
 *
 * @param {string[]} s - The source array of words to compare.
 * @param {string[]} t - The target array of words to match against.
 * @param {boolean} allowSloppySpelling - If true, allows a tolerance of one character difference (Damerau-Levenshtein distance of 1) between words.
 * @param {boolean} heedOrder - If true, considers the order of words in the target array when calculating the score.
 * @returns {number} The calculated score. If `heedOrder` is true, the score is based on the number of correctly ordered matches. Otherwise, it is the count of unique matches.
 */
function calculateScore(s, t, allowSloppySpelling, heedOrder) {
 
  const errorsAllowed = allowSloppySpelling ? 1 : 0;
  let hits = [];

  for (let w1 of s) {
    for (let w2 of t) {
      if (damerauLevenshtein(w1, w2) <= errorsAllowed) {
        hits.push(w2);
        break;
      }
    }
  }

  hits = [...new Set(hits)]; 

  if (heedOrder) {
    const correct = t.length - damerauLevenshtein(hits, t);
    // console.log('[DEBUG] Correct:', correct);
    // console.log('[DEBUG] Hits:', hits);
    // console.log('[DEBUG] Target:', t);
    return correct;
  } else {
    return hits.length;
  }
}



function mean(arr) {
  if (arr.length === 0) {
    throw new Error("The arithmetic mean of an empty array is undefined.");
  }
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}


// Sample sd (div N-1)
function sd(arr) {
  const m = mean(arr);
  return Math.sqrt(arr.reduce((sum, val) => sum + (val - m) ** 2, 0) / arr.length);
}



/**
 * Calculates various working memory scores based on parsed experimental data.
 *
 * @param {Array<Object>} parsedData - The parsed data from the experiment. Each object represents a trial and should include:
 *   - {string} phase - The phase of the trial (e.g., 'test').
 *   - {string} task - The task type (e.g., 'span_task').
 *   - {number} num_items - The number of items in the trial.
 *   - {number} correctly_verified - The number of items correctly verified in the trial.
 *   - {number} correctly_recalled - The number of items correctly recalled in the trial.
 * @param {number} [threshold=2/3] - The success rate threshold for determining the working memory capacity (WMC).
 * 
 * @returns {Object} An object containing the following working memory scores:
 *   - {number} wmc - The working memory capacity, defined as the largest set size where the success rate exceeds the threshold.
 *   - {number} pcu - The proportion of correctly recalled items per trial, averaged across trials.
 *   - {number} pcl - The overall proportion of correctly recalled items across all trials.
 *   - {number} anu - The proportion of trials where all items were correctly recalled, averaged across trials.
 *   - {number} anl - The proportion of items in trials where all items were correctly recalled, relative to the total number of items.
 *   - {number} accuracy - The overall accuracy of item verification across all trials.
 */
function wmScores(parsedData, threshold = 2 / 3) {
  // Filter only 'test' phase trials
  const testData = parsedData.filter(d => d.phase === 'test' && d.task === 'span_task');

  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  const mean = (arr) => arr.length === 0 ? 0 : sum(arr) / arr.length;

  const accuracy = sum(testData.map(d => d.correctly_verified || 0)) /
                   sum(testData.map(d => d.num_items || 1));

  const pcu = mean(testData.map(d => (d.correctly_recalled || 0) / (d.num_items || 1)));
  const pcl = sum(testData.map(d => d.correctly_recalled || 0)) /
              sum(testData.map(d => d.num_items || 1));

  const anu = mean(testData.map(d => (d.correctly_recalled === d.num_items ? 1 : 0)));
  const anl = sum(testData.map(d => 
    d.num_items * (d.correctly_recalled === d.num_items ? 1 : 0)
  )) / sum(testData.map(d => d.num_items || 1));

  // Group trials by num_items
  const groupedBySetSize = {};
  testData.forEach(d => {
    const k = d.num_items;
    if (!groupedBySetSize[k]) groupedBySetSize[k] = [];
    groupedBySetSize[k].push(d);
  });

  let wmc = 0;
  Object.entries(groupedBySetSize).forEach(([setSize, trials]) => {
    const successRate = trials.filter(d => d.correctly_recalled === d.num_items).length / trials.length;
    if (successRate > threshold) {
      wmc = Math.max(wmc, parseInt(setSize));
    }
  });

  return { wmc, pcu, pcl, anu, anl, accuracy };
}




/**
 * Shuffles the elements of an array in place using the Fisher-Yates algorithm.
 * 
 * @param {Array} array - The array to be shuffled. The array is modified in place.
 * @returns {void} This function does not return a value.
 */
function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}



/**
 * A generator function that removes duplicate elements from an array,
 * shuffles the array, and yields its elements in a continuous loop.
 *
 * @generator
 * @param {Array} arr - The input array containing elements to be shuffled.
 * @yields {*} - The next element from the shuffled array in a continuous cycle.
 */
function* shuffleLines(arr) {
  let lines = [...new Set(arr)]; // remove duplicates if needed

  while (true) {
    shuffle(lines); // Shuffle before each cycle
    for (const line of lines) {
      yield line;
    }
  }
}



/**
 * Creates an infinite shuffler for an array of items.
 * The shuffler generates a shuffled sequence of the array elements
 * and allows retrieving a specified number of items from the shuffled sequence.
 *
 * @param {Array} itemsArray - The array of items to shuffle. Must be a valid array.
 * @returns {Object} An object with a `getSet` method.
 * @throws {Error} Throws an error if the input is not an array.
 *
 * @property {Function} getSet - Retrieves a specified number of items from the shuffled sequence.
 * @param {number} size - The number of items to retrieve from the shuffled sequence.
 * @returns {Array} An array containing the specified number of shuffled items.
 */
function createInfiniteShuffler(itemsArray) {
  if (!Array.isArray(itemsArray)) {
    throw new Error('Expected an array but got: ' + typeof itemsArray);
  }

  const generator = shuffleLines(itemsArray);

  return {
    getSet: function(size) {
      const result = [];
      for (let i = 0; i < size; i++) {
        result.push(generator.next().value);
      }
      return result;
    }
  };
}



  /**
   * Creates a random sampler object for an array of strings.
   * The sampler trims whitespace from each string, removes duplicates,
   * and provides a method to generate a random sample of specified size.
   *
   * @param {string[]} itemsArray - An array of strings to sample from.
   * @returns {Object} An object with a `getSet` method.
   * @throws {Error} Throws an error if the input is not an array of strings.
   *
   * @property {Function} getSet - Generates a lazy iterator over a random sample of the specified size.
   * @param {number} size - The number of items to include in the random sample.
   * @returns {Iterator<string>} An iterator over the random sample.
   */
  function createRandomSampler(itemsArray) {
    if (!Array.isArray(itemsArray)) {
      throw new Error("Expected an array of strings");
    }

    const items = [...new Set(itemsArray.map(line => line.trim()))];
  
    return {
      getSet: function(size) {
        // Return a lazy iterator over a random sample
        const sample = jsPsych.randomization.sampleWithoutReplacement(items, size);
        return sample[Symbol.iterator](); // convert array to iterator
      }
    };
  }
  


/**
 * Asynchronously loads resources for the span task, including a list of consonants
 * and a list of operations with their corresponding answers.
 *
 * @async
 * @function
 * @returns {Promise<Object>} A promise that resolves to an object containing:
 *   - `consonantList` {string[]} An array of consonants loaded from a text file.
 *   - `operationList` {Array<Object>} An array of operation objects, where each object contains:
 *       - `problem` {string} The operation problem (e.g., a math equation).
 *       - `answer` {string} The answer to the operation problem.
 *
 * @throws {Error} If there is an issue fetching or processing the resources.
 */
async function loadSpanTaskResources() {
  const [consonants, operations] = await Promise.all([
    fetch('data/span_task/consonants.txt').then(res => res.text()),
    fetch('data/span_task/operations.txt').then(res => res.text())
  ]);

  return {
    consonantList: consonants.trim().split('\n'),
    operationList: operations.trim().split('\n').map(line => {
      const [problem, answer] = line.split('\t');
      return { problem: problem.trim(), answer: answer.trim() };
    })
  };
} 



/**
 * Builds a sequence of practice trials for a span task task involving math problems only.
 *
 * @param {Iterator} processingItems - An iterator that provides math problem objects with `problem` and `answer` properties.
 * @param {number} practiceProcessingItems - The number of practice trials to generate.
 * @param {Object} responses - A mapping of possible answers to their corresponding key codes.
 * @param {number} responseDisplayTime - The duration (in milliseconds) to display feedback after each trial.
 * @returns {Array<Object>} An array of trial objects to be used in the jsPsych experiment timeline.
 *
 * Each trial object includes:
 * - A math problem presented to the participant.
 * - Feedback on whether the participant's response was correct or incorrect.
 * - A final summary message displaying the total number of problems and the number of correct answers.
 */
function buildPracticeTrials(processingItems, practiceProcessingItems, responses, responseDisplayTime) {
  const trials = [];

  for (let i = 0; i < practiceProcessingItems; i++) {
    const operation = processingItems.next().value; 

    trials.push({
      type: jsPsychHtmlKeyboardResponse,
      stimulus: `<div class="equation-block">${operation.problem}</div>`,
      choices: Object.values(responses),
      data: {
        task: 'math_problem',
        correct_answer: responses[operation.answer],
        problem: operation.problem
      },
      on_finish: function(data) {
        data.correct = data.response === data.correct_answer;
      }
    });

    trials.push({
      type: jsPsychHtmlKeyboardResponse,
      stimulus: function() {
        const lastTrial = jsPsych.data.get().last(1).values()[0];
        const feedback = lastTrial.correct ? 'Correct!' : 'Incorrect!';
        return `<div class="feedback-block">${feedback}</div>`;
      },
      choices: "NO_KEYS",
      trial_duration: responseDisplayTime
    });
  }

  // Final summary message
  trials.push({
    type: jsPsychHtmlKeyboardResponse,
    stimulus: function() {
      // Get all math_problem trials from this timeline
      const mathTrials = jsPsych.data.get().filter({ task: 'math_problem' }).values();
      const total = mathTrials.length;
      const correct = mathTrials.filter(t => t.correct).length;
  
      return `
        <div class="experiment-container centered">
          Out of ${total} problems, you answered <strong>${correct}</strong> correctly.
        
          <p class="prompt">Press <strong>SPACE</strong> to continue.</p>
        </div>`;
    },
    choices: [' '] 
  });

  return trials;
}



/**
 * Calculates a timeout value based on reaction times from a specific task.
 *
 * @param {number} timeOutFactor - A multiplier applied to the standard deviation of reaction times.
 * @param {number} measureTimeAfterTrial - The number of trials to skip before considering reaction times.
 * @returns {number} The calculated timeout in milliseconds. Defaults to 3000ms if no valid reaction times are found.
 *
 * @throws {Error} If the reaction times contain invalid or non-numeric values.
 */
function calculateTimeout(timeOutFactor, measureTimeAfterTrial) {  
  const times = jsPsych.data.get().filter({ task: 'math_problem' }).select('rt').values.slice(measureTimeAfterTrial);

  if (!times.length || times.some(v => typeof v !== 'number' || isNaN(v))) {
    console.warn('[DEBUG] No valid RTs found, defaulting timeout to 3000ms');
    return 3000;
  }

  const calculatedTimeout = Math.floor(mean(times) + timeOutFactor * sd(times));
  // console.log('[DEBUG] Calculated Timeout:', calculatedTimeout);
  return calculatedTimeout;
}




/**
 * Builds a memory task timeline for a span task experiment.
 *
 * @param {boolean} single_letters - Indicates whether the memory task involves single letters or sequences of letters.
 * @param {Object} targetItems - An object providing methods to retrieve target sequences for the memory task.
 * @param {Iterator} processingItems - An iterator providing processing task items (e.g., math problems).
 * @param {Array} levels - An array of difficulty levels for the memory task.
 * @param {number} itemsPerLevel - The number of items to include per difficulty level.
 * @param {Object} responses - A mapping of correct answers to response keys for the processing task.
 * @param {number} timeOutFactor - A factor to adjust timeout durations for the processing task.
 * @param {boolean} measureTimeAfterTrial - Whether to measure response times after each trial.
 * @param {number} targetDisplayTime - The duration (in milliseconds) to display target letters.
 * @param {boolean} allowSloppySpelling - Whether to allow minor spelling errors in the recall task.
 * @param {boolean} pseudoRandomTargets - Whether to use pseudo-randomized target sequences.
 * @param {boolean} heedOrder - Whether to enforce the order of recalled items.
 * @param {string} phase - The current phase of the experiment (e.g., "practice" or "test").
 * @returns {Array} memoryTimeline - An array of timeline objects for the memory task.
 *
 * @description
 * This function generates a timeline for a memory task that alternates between
 * processing trials (e.g., solving math problems) and memory trials (e.g., recalling
 * a sequence of letters). Each processing trial may display a letter if the participant
 * responds correctly and within the allowed time. After completing all processing trials
 * for a set, participants are asked to recall the sequence of letters they saw.
 *
 * The function supports various customization options, including difficulty levels,
 * timeout adjustments, and recall scoring rules. It also records detailed data for
 * each trial, such as response accuracy, reaction times, and recall performance.
 */
function buildMemoryTrials(single_letters,targetItems, processingItems, levels, itemsPerLevel, responses, timeOutFactor,
  measureTimeAfterTrial, targetDisplayTime, allowSloppySpelling, pseudoRandomTargets, heedOrder, phase) {
  const memoryTimeline = [];
  const sets = jsPsych.randomization.shuffle(jsPsych.randomization.repeat(levels, itemsPerLevel));

  sets.forEach((level, setIndex) => {

    const sequence = targetItems.getSet(level); //calls createInfiniteShuffler or createRandomSampler
    const operationsSample = Array.from({length: 50}, () => processingItems.next().value);

    let opIndex = 0;
    let shownLetters = [];
    let pendingLetters = [...sequence];

    const processingTimeline = {
      timeline: [
        // Math trial
        {
          type: jsPsychHtmlKeyboardResponse,
          stimulus: function(){
            const operation = operationsSample[opIndex];
            jsPsych.data.addProperties({ current_operation: operation });
            return `<div class="equation-block">${operation.problem}</div>`;
          },
          choices: Object.values(responses),
          trial_duration: function() {
            const lastData = jsPsych.data.get().last(1).values()[0];
            return lastData.calculatedTimeout || defaultTimeout;
          },          
          data: {
            task: 'processing_with_memory',
            set_no: setIndex + 1,
            level: level
          },
          on_finish: function(data) {
            const operation = jsPsych.data.get().last(1).trials[0].current_operation;
            data.correct_answer = responses[operation.answer];
            data.problem = operation.problem;
            data.correct = data.response === data.correct_answer;
            data.timeout = !data.response;
            // console.log('[DEBUG] Processing trial:', { correct_answer: data.correct_answer, problem: data.problem, correct: data.correct, timeout: data.timeout });
            if (!data.timeout) {
              const letterToShow = pendingLetters.shift();
              shownLetters.push(letterToShow);
              data.letterToShow = letterToShow;
            } else {
              data.letterToShow = null;
            }
    
            opIndex++;
          }
        },

        // Timeout warning 
        {
          timeline: [
            {
              type: jsPsychHtmlKeyboardResponse,
              stimulus: `<div class="feedback-block">You are out of time!</div>`,
              choices: "NO_KEYS",
              trial_duration: targetDisplayTime
            },
          ],
          conditional_function: function(){
            return jsPsych.data.get().last(1).values()[0].timeout;
          }
        },

        // Letter display — only if not a timeout
        {
          timeline: [
            {
              type: jsPsychHtmlKeyboardResponse,
              stimulus: function(){
                const last = jsPsych.data.get().last(1).values()[0];
                const letter = last.letterToShow ? last.letterToShow : ''; 
                return `<div class="letter-block">${letter}</div>`;
              },
                choices: "NO_KEYS",
                trial_duration: targetDisplayTime
              },
            ],
          conditional_function: function(){
            return !jsPsych.data.get().last(1).values()[0].timeout;
          }
        },
      ],
    
      loop_function: function(){
        return pendingLetters.length > 0;
      }
    };

    memoryTimeline.push(processingTimeline); 
    // Add recall trial
    memoryTimeline.push({
      type: jsPsychSurveyText,
      questions: [{ prompt: `
          <div class="experiment-container centered">
          <p>Enter the letters you just saw and press ENTER:</p>` 
        }],
      data: {
        task: 'span_task',
        phase: phase,
        set_id: setIndex + 1,
        num_items: sequence.length,
        correct_sequence: sequence,
        measure_time_after_trial: measureTimeAfterTrial,
        time_out_factor: timeOutFactor,
        allow_sloppy_spelling: allowSloppySpelling,
        pseudo_random_targets: pseudoRandomTargets,
        heed_order: heedOrder,
      },      
      on_finish: function(data){        
        let entered = (data.response?.Q0 || '').toLowerCase().replace(',', ' ');
        let enteredLetters = single_letters
          ? entered.replace(/\s+/g, '').split('')
          : entered.trim().split(/\s+/);
        const correctSequence = data.correct_sequence.map(c => c.toLowerCase());
        const recalled = calculateScore(enteredLetters, correctSequence, allowSloppySpelling, heedOrder);
        data.proportion_recalled = recalled / correctSequence.length;
        // console.log('[DEBUG] Recall:', { enteredLetters, correctSequence, recalled });
        data.recalled_items = enteredLetters;
        data.correctly_recalled = recalled;
        data.correctly_verified = jsPsych.data.get()
          .filter({ task: 'processing_with_memory', set_no: setIndex + 1 })
          .filter({ correct: true })
          .count() || 0; 
        const rts = jsPsych.data.get()
          .filter({ task: 'processing_with_memory', set_no: setIndex + 1 })
          .select('rt').values;
        data.mean_rt = rts.length ? Math.round(mean(rts)) : '';
        data.max_rt = rts.length ? Math.max(...rts) : '';

      }
    });
  });

  return memoryTimeline;
}



/**
 * Creates a span task timeline.
 *
 * @async
 * @function createSpanTask
 * @param {Object} spanTaskConfig - Configuration object for the span task.
 * @param {boolean} spanTaskConfig.single_letters - Whether to use single letters as targets.
 * @param {number} spanTaskConfig.practiceProcessingItems - Number of processing items for practice trials.
 * @param {number} spanTaskConfig.practiceLevels - Number of levels for practice trials.
 * @param {number} spanTaskConfig.practiceItemsPerLevel - Number of items per level for practice trials.
 * @param {number} spanTaskConfig.levels - Number of levels for test trials.
 * @param {number} spanTaskConfig.itemsPerLevel - Number of items per level for test trials.
 * @param {number} spanTaskConfig.timeOutFactor - Factor to calculate timeout for trials.
 * @param {boolean} spanTaskConfig.measureTimeAfterTrial - Whether to measure time after each trial.
 * @param {number} spanTaskConfig.targetDisplayTime - Time (in ms) to display target items.
 * @param {number} spanTaskConfig.responseDisplayTime - Time (in ms) to display response options.
 * @param {boolean} spanTaskConfig.allowSloppySpelling - Whether to allow minor spelling errors in responses.
 * @param {boolean} spanTaskConfig.pseudoRandomTargets - Whether to use pseudo-randomized targets.
 * @param {boolean} spanTaskConfig.heedOrder - Whether to enforce the order of target items in responses.
 * @returns {Promise<Array>} A promise that resolves to the timeline array for the span task.
 */
async function createSpanTask(spanTaskConfig) {
  const {
    single_letters,
    practiceProcessingItems,
    practiceLevels,
    practiceItemsPerLevel,
    levels,
    itemsPerLevel,
    timeOutFactor,
    measureTimeAfterTrial,
    targetDisplayTime,
    responseDisplayTime,
    allowSloppySpelling,
    pseudoRandomTargets,
    heedOrder
  } = spanTaskConfig;


  const timeline = [];
  const { consonantList, operationList } = await loadSpanTaskResources();


  // Set up items generator
  let targetItems;
  if (pseudoRandomTargets) {
    targetItems = createInfiniteShuffler(consonantList);
  } else {
    targetItems = createRandomSampler(consonantList);
  }
  const processingItems = shuffleLines(operationList);

  // Math-only practice trials
  const practiceTrials = buildPracticeTrials(
    processingItems,
    practiceProcessingItems,
    window.responses,
    responseDisplayTime
  );

  timeline.push({
    timeline: practiceTrials,
    on_timeline_finish: function() {

      // Calculate timeout based on previous math trials
      const calculatedTimeout = calculateTimeout(timeOutFactor, measureTimeAfterTrial);
      jsPsych.data.addProperties({ calculatedTimeout });
    }
  });

  // Add instructions for the memory practice task
  timeline.push({
    type: jsPsychHtmlKeyboardResponse,
    // TODO: seperate the letters by spaces ('h w k j') ?
    stimulus: `
      <div class="experiment-container justified">
        <h2>Practice Phase - Part 3</h2>
        <p>After each equation, a letter will now appear. You should read it aloud and memorize it until you are prompted with a question mark to enter the letters in the <strong>correct order</strong>. Press "Enter" when you're done.<br><br>

        Feel free to use upper or lower case in your answers. The letters can be seperated by spaces or not, but don't use any other characters. For instance:
        <div class="example-block">
          Correct: <em>"h w k j"</em>, <em>"hwkj"</em>, <em>"H W K J"</em>, <em>"HWKJ"</em> 
        </div>
       
        <div class="example-block">
          Incorrect: <em>"h,w,k,j"</em> or <em>"h-w-k-j"</em>
        </div>

        </p>

        <div style="text-align: center;">
        Please place your fingers on the <span class="key">${window.responses.n.toUpperCase()}</span> and <span class="key">${window.responses.y.toUpperCase()}</span> keys. <br><br>
        </div>
        
        <p class="prompt">Press <strong>SPACE</strong> to continue.</p>
      </div>
    `,
    choices: " "
  });

  // Math + memory task practice trials
  const practiceMemoryTimeline = buildMemoryTrials(
    single_letters,
    targetItems,
    processingItems,
    practiceLevels,
    practiceItemsPerLevel,
    window.responses,
    timeOutFactor,
    measureTimeAfterTrial,
    targetDisplayTime,
    allowSloppySpelling,
    pseudoRandomTargets,
    heedOrder,
    'practice'
  );
  timeline.push(...practiceMemoryTimeline);

  // Add instructions for the memory test task
  timeline.push({
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
      <div class="experiment-container justified">
        <h2>Experiment Phase</h2>
        <p>You now understand how the task works. We will begin the actual <strong>memory test</strong>. </p>
        
        <p>
          Respond <strong>as quickly and accurately as possible</strong> — each item has a time limit, so you will need to work fast.
        </p>

        <p>
          Your final score will reflect your <strong>accuracy in both math and memory tasks</strong>. 
          Memory scores depend on one's memorizing capacities but note that a score of <strong>0 is extremely unlikely</strong> and usually indicates low effort rather than ability.
        </p>

        <p>
          Your memory score will be shown at the end of the test. Stay focused and do your best — your performance is crucial for the study!
        </p>

        <div style="text-align: center;">
        Please place your fingers on the <span class="key">${window.responses.n.toUpperCase()}</span> and <span class="key">${window.responses.y.toUpperCase()}</span> keys. <br><br>
        </div>
        
        <p class="prompt">Press <strong>SPACE</strong> to begin.</p>
      </div>
    `,
    choices: " "
  });


  // Math + memory task test trials
  const memoryTimeline = buildMemoryTrials(
    single_letters,
    targetItems,
    processingItems,
    levels,
    itemsPerLevel,
    window.responses,
    timeOutFactor,
    measureTimeAfterTrial,
    targetDisplayTime,
    allowSloppySpelling,
    pseudoRandomTargets,
    heedOrder,
    'test'
  );
  timeline.push(...memoryTimeline);
   
  timeline.push({
    type: jsPsychHtmlKeyboardResponse,
    stimulus: function() {
      // This runs at the time the trial is displayed
      const wmc = wmScores(jsPsych.data.get().values()).wmc;
      return `
        <div class="experiment-container justified">
          <h2>You correctly memorized up to ${wmc} letters.</h2>
  
          <p>Thank you for your participation! We know that this last part is quite challenging. We hope that you enjoyed it!</p>
  
          <p>The experiment is now complete. We'll ask for your <strong>quick feedback</strong> on the next page before you can submit your data. We also provide a page with the study's purpose if you're interested.</p>
  
          To send your data and validate your participation, you need to click the <strong>Return to Prolific</strong> button on the last page. <br><br>
  
          <p class="prompt">Press <strong>ENTER</strong> to continue.</p>
        </div>
      `;
    },
    choices: ["Enter"]
  });

  return timeline;
}

