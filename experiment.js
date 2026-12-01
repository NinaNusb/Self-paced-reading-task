/* 
Here is where the experiment process is designed.
*/

// Indicate the experimental list to be used 
const assignedListExp1 = 1;
const assignedListExp2 = 1;

// Indicate the type of phenomena (will be added to the filename)
const type = "dep" 


const participantID = generateParticipantID();
const { prolificPID, studyID, sessionID } = parseUrlParams();

// Setup the keys participants will use to respond
window.responses = {
  y: 'j', // key to be pressed when the answer is correct
  n: 'f' // key to be pressed when the answer is incorrect
};

// Values to be added to the instructions
window.timeOfExperiments = {
  memory : "10",
  reading : "20"
};

window.fontSize = '24px'; // font size for the text presented

const maxChars = 200 // length limit for participants' typed responses

const relevant_words = [
  "memory", "read", "word", "sentence", "recall", "task",
  "comprehension", "test", "memorization", "memorize", "remember",
  "math", "mathematics", "operation", "problem", "equation", "letter", "digit",
  "capacity", "attention", "focus", "concentration", "distraction", "recalling", 
  "processing", "item", "sequence", "order", "performance", "understanding", "understand",
  "remembering"
];

// Setup the span task parameters
// Note: Comments have been copy pasted from von der Malsburg's original code
const spanTaskConfig = { 
  // Whether the task involves words or letters.
  single_letters: true,

  // NUMBER OF ITEMS FOR PROCESSING TRIALS. DON'T SET THIS NUMBER TOO LOW! 15
  practiceProcessingItems: 10,  

  // NUMBER OF ITEMS FOR PRACTIVE TRIALS. THESE CAN BE FEW. 3,4
  practiceLevels: [2, 3, 4],
  // Number of trials in the second practice phase per level. 
  // Here, there are 4 practice trials because there are 2 levels (2 and 3) and 2 trials per level.
  practiceItemsPerLevel: 1,

  // MEMORY LEVELS IN ACTUAL TEST, ORDER DOESN'T MATTER 2,3,4,5,6,7
  levels: [2, 3, 4, 5, 6],
  // NUMBER OF SETS PER SIZE. WE RECOMMEND 3.
  itemsPerLevel: 2,
  // TIME-OUT FACTOR: MEAN RT PLUS HOW MANY STANDARD DEVIATIONS?
  //  the time after which the presentation of the processing item is interrupted and the response is counted as wrong.
  timeOutFactor: 2.5,

  // HOW MANY CALIBRATION TRIALS SHOULD BE EXCLUDED FROM TIME-OUT CALCULATION?
  // measureTimeAfterTrial: When first exposed to the task, participants often take much longer than later.
  // Therefore, it’s advisable to measure processing time only after a number of practice trials. 
  // This variable controls when the measurements start.
  measureTimeAfterTrial: 2,

  // PRESENTATION DURATION TARGET ITEMS
  targetDisplayTime: 1000,
  // PRESENTATION DURATION ACCURACY FEEDBACK
  responseDisplayTime: 1000,
  // Whether or not minor typos are corrected for when people enter the recalled
  // items.  If set to true the entered item is counted as correct if there's at
  // most one of the following types of typos: omission of a caracter, addition of
  // a character, substitution of a character, two adjacent characters are
  // swapped.
  // Note: Don't use this if your target items are very short, e.g. single digits,
  // because by substitution every digit can be turned into the correct one.
  allowSloppySpelling: false,

  // If pseudo_random_targets is set to True, the list of recall items will be
  // shuffled, iterated over, and re-shuffled once the last element of the list
  // has been presented.  If set to False, random items will be selected from the
  // list in every trial
  pseudoRandomTargets: true,

  // If the order of recalled items does not matter, set this to False. 
  // If recalled items should be entered in the order in which they were presented, set this to True. 
  // Items that are correctly recalled but in the wrong position will then not count towards the score.
  heedOrder: true,
};


// Gobal variables
let correctAnswers = 0;
let wrongAnswers = 0;
let globalPrecision = 0;
let globalRecall = 0;
let globalAccuracy = 0;

createLayout();

// Set up jsPsych session
var jsPsych = initJsPsych({
  display_element: 'jspsych-container',
  show_progress_bar: true,
  message_progress_bar: 'Progress',
  on_finish: function () {
    const allData = jsPsych.data.get().json();
    const parsedData = JSON.parse(allData);

    const scores = wmScores(parsedData);

    // Initialize CSV strings
    const spanTaskHeader = 'participantID,prolificPID,phase,set_id,num_items,correctly_recalled,correctly_verified,mean_rt,max_rt,presented_items,recalled_items,proportion_recalled,calculated_timeout,measure_time_after_trial,time_out_factor,allow_sloppy_spelling,pseudo_random_targets,heed_order\n';
    const demographicsHeader = 'participantID,prolificPID,studyID,sessionID,age,nativeLanguage,nativeLanguage2,nativeLanguage3,birthCountry,longestCountry,gender,education,expList1,expList2,instructionCheck1,instructionCheck2,instructionCheck3,precision,recall,accuracy,attentionCheck1,attentionCheck2,wmc,pcu,pcl,anu,anl,span_acc,difficulty,readingStrategy,memoryStrategy,studyPurpose\n';
    const trialsHeader = 'participantID,expList1,expList2,setID,sentID_in_set,sentID_in_dataset,sent_presentation_order,wordID,word,reactionTime,nsubj,nsubj_i,root,root_i,root_length,root_zipf,dep_length,task,tag,sentence_structure,tense,theme,numerosity,num_words,question,answer,dataset\n';

    let spanTaskCSV = spanTaskHeader;
    let demographicsCSV = demographicsHeader;
    let trialsCSV = trialsHeader;

    // Iterate through each trial to construct CSV rows
    parsedData.forEach(trial => {

       // Handle Span Task
      const calculatedTimeout = jsPsych.data.get().last(1).values()[0].calculatedTimeout || ''; // Fetch calculatedTimeout
     
      if (trial.task === 'span_task') {
        const spanTaskRow = [
          participantID || '',
          prolificPID || '',
          trial.phase || '',
          trial.set_id || '',
          trial.num_items || '',
          trial.correctly_recalled || '',
          trial.correctly_verified || '',
          trial.mean_rt || '',
          trial.max_rt || '',
          `"${trial.correct_sequence}"`,
          `"${trial.recalled_items}"`,
          trial.proportion_recalled || '',
          calculatedTimeout,
          trial.measure_time_after_trial || '',
          trial.time_out_factor || '',
          trial.allow_sloppy_spelling !== undefined ? trial.allow_sloppy_spelling : '',
          trial.pseudo_random_targets !== undefined ? trial.pseudo_random_targets : '',
          trial.heed_order !== undefined ? trial.heed_order : ''
        ].join(',') + '\n';
        spanTaskCSV += spanTaskRow;
      }

      // Handle Demographics
      if (trial.task === 'demographics') {
        // Get the latest feedback responses from parsedData
        const difficultyTrial = parsedData.find(t => t.question === 'difficulty');
        const readingStrategyTrial = parsedData.find(t => t.question === 'reading_strategy');
        const memoryStrategyTrial = parsedData.find(t => t.question === 'memory_strategy');
        const studyPurposeTrial = parsedData.find(t => t.question === 'study_purpose');
        
        // Retrieve instruction check answers
        const instructionCheck1 = trial.instructionCheck1 || '';
        const instructionCheck2 = trial.instructionCheck2 || '';
        const instructionCheck3 = trial.instructionCheck3 || '';

        // Retrieve attention check results
        const attentionCheck1Trial = parsedData.find(t => t.hasOwnProperty('attentionCheck1'));
        const attentionCheck1Result = attentionCheck1Trial ? attentionCheck1Trial.attentionCheck1 : 'Not completed';
        const attentionCheck2Trial = parsedData.find(t => t.hasOwnProperty('attentionCheck2'));
        const attentionCheck2Result = attentionCheck2Trial ? attentionCheck2Trial.attentionCheck2 : 'Not completed';

        const demographicsRow = [
          participantID || '',
          prolificPID || '',
          studyID || '',
          sessionID || '',
          trial.response.age || '',
          `"${trial.response.nativeLanguage || ''}"`,
          `"${trial.response.nativeLanguage2 || ''}"`,
          `"${trial.response.nativeLanguage3 || ''}"`,
          `"${trial.response.birthCountry || ''}"`,
          `"${trial.response.longestCountry || ''}"`,
          `"${trial.response.gender || ''}"`,
          `"${trial.response.education || ''}"`,
          assignedListExp1 || '',
          assignedListExp2 || '',
          `"${instructionCheck1}"`,
          `"${instructionCheck2}"`,
          `"${instructionCheck3}"`,
          globalPrecision,  
          globalRecall,
          globalAccuracy,
          `"${attentionCheck1Result}"`,
          `"${attentionCheck2Result}"`,
          scores.wmc,
          scores.pcu,
          scores.pcl,
          scores.anu,
          scores.anl,
          scores.accuracy,
          difficultyTrial ? `"${difficultyTrial.response}"` : '',                       
          readingStrategyTrial ? `"${readingStrategyTrial.responses.reading_strategy || ''}"` : '',
          memoryStrategyTrial ? `"${memoryStrategyTrial.responses.memory_strategy || ''}"` : '',
          studyPurposeTrial ? `"${studyPurposeTrial.response.Q0 || ''}"` : '' 
        ].join(',') + '\n';
        demographicsCSV += demographicsRow;
    }

      // Handle Trials
      if (['training', 'training_comprehension_question', 'training_feedback', 'reading', 'comprehension_question', 'underline_display', 'feedback'].includes(trial.task)) {
        const trialsRow = [
          participantID || '',
          assignedListExp1 || '',
          assignedListExp2 || '',
          trial.setID || '',
          trial.sentID_in_set || '',
          trial.sentID_in_dataset || '',
          trial.sent_presentation_order || '',
          trial.wordID || '',
          `"${trial.word || ''}"`,
          trial.rt || '',
          trial.nsubj || '',
          trial.nsubj_i || '',
          trial.root || '',
          trial.root_i || '',
          trial.root_length || '',
          trial.root_zipf || '',
          trial.dep_length || '',
          trial.task || '',
          trial.tag || '',
          trial.sentence_structure || '',
          trial.tense,
          trial.theme,
          trial.numerosity,
          trial.num_words,
          `"${trial.question || ''}"`,
          `"${trial.answer || ''}"`,
          trial.dataset || ''
        ].join(',') + '\n';
        trialsCSV += trialsRow;
      }
    });

    // Save data
    saveData(`${type}_participant${participantID || 'unknown'}_span_task`, spanTaskCSV)
    saveData(`${type}_participant${participantID || 'unknown'}_demographics`, demographicsCSV)
    saveData(`${type}_participant${participantID || 'unknown'}_trials`, trialsCSV)
      .then(() => {
        console.log('All data saved successfully.');
        displayEndScreen();
      })
      .catch((error) => {
        console.error('Error saving all data:', error);
        displayErrorScreen();
      });
    
  }
});



// Data preparation
const experimentalList = loadStimuli(`data/experimental_lists/exp-1/list_${assignedListExp1}.csv`);
const fillers = loadStimuli(`data/experimental_lists/exp-2/list_${assignedListExp2}.csv`);

const shuffledSample = prepareSample(participantID, experimentalList, fillers);

// Structure of the experiment
async function runExperiment() {
  let timeline = [];

  timeline.push(createWelcomeScreen());
  timeline.push(createConsentScreen());
  timeline.push(createCaptchaScreen());

  timeline.push(createDemographicScreen());

  timeline.push(createGeneralInstructionsLoop(relevant_words));
  timeline.push(exitTrial); // Conditional exit page if failed all attempts
  timeline.push(createReadingInstructionsScreen());
  timeline = timeline.concat(createTrainingPhase());

  timeline.push(createExperimentTitleScreen());
  timeline.push(attentionCheck1);
  const trials = generateTrials(shuffledSample, participantID);
  timeline = timeline.concat(trials);
  timeline.push(createBreakScreen());

  timeline.push(createMemoryInstructionsScreen());
  timeline.push(attentionCheck2);
  timeline.push(createReminderScreen());
  const spanTask = await createSpanTask(spanTaskConfig);
  timeline.push(...spanTask);

  timeline.push(createDifficultyScreen());
  timeline.push(createReadingStrategyFeedback(maxChars));
  timeline.push(createMemoryStrategyFeedback());
  timeline.push(createStudyPurposeScreen(maxChars));

  timeline.push(createDebriefScreen());


  jsPsych.run(timeline);
}

runExperiment(); 
 


  