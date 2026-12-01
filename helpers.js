//################################### FUNCTION FOR GETTING PARTICIPANT ID ###################################
/**
 * Generates a unique participant ID.
 *
 * The ID is composed of three parts:
 * 1. The last 6 digits of the current timestamp.
 * 2. A random 6-digit number.
 * 3. A high-resolution time as an integer, padded to 6 digits.
 *
 * @returns {string} A unique participant ID.
 */
function generateParticipantID() {
  const timestamp = Date.now().toString().slice(-6); // Last 6 digits of current timestamp
  const randomPart = Math.floor(Math.random() * 1000000).toString().padStart(6, '0'); // Random 6-digit number
  const uniquePart = Math.floor(performance.now()).toString().padStart(6, '0'); // High-resolution time as integer
  return `${timestamp}${randomPart}${uniquePart}`;
}


function parseUrlParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    prolificPID: params.get('PROLIFIC_PID'),
    studyID: params.get('STUDY_ID'),
    sessionID: params.get('SESSION_ID')
  };
}



//################################### FUNCTIONS FOR SAMPLING AND PREPARING STIMULI ###################################


/**
 * Assigns a list to a participant based on the list with the minimum number of assignments.
 * The function retrieves the list assignment counts from localStorage, finds the list(s) with the minimum assignments,
 * randomly selects one of those lists, assigns it to the participant, increments the assignment count, and updates localStorage.
 *
 * @returns {number} The index of the assigned list.
 */
function assignListToParticipant() {
  // Get the list assignment counts from localStorage
  let listAssignments = JSON.parse(localStorage.getItem('listAssignments'));

  // Find the list with the minimum number of assignments
  let minAssignments = Math.min(...listAssignments);
  
  // Get the indexes of all lists with the minimum number of assignments
  let availableLists = [];
  for (let i = 0; i < listAssignments.length; i++) {
      if (listAssignments[i] === minAssignments) {
          availableLists.push(i);
      }
  }
  
  // Randomly choose one of the available lists
  let randomListIndex = availableLists[Math.floor(Math.random() * availableLists.length)];
  
  // Assign the list to the participant (using session storage, cookies, or a backend to remember)
  localStorage.setItem('assignedList', randomListIndex);
  
  // Increment the count of the assigned list
  listAssignments[randomListIndex]++;
  localStorage.setItem('listAssignments', JSON.stringify(listAssignments));

  return randomListIndex;
}

/**
 * Fetches the content of a URL synchronously.
 *
 * @param {string} url - The URL to fetch the content from.
 * @returns {string} The content of the URL.
 * @throws {Error} If the request fails.
 */
function fetchURLContentSync(url) {
  var request = new XMLHttpRequest();
  request.open("GET", url, false); // Set the third parameter to false for a synchronous request
  request.send(null);

  if (request.status === 200) {
    return request.responseText;
  } else {
    throw new Error("Request failed: " + request.statusText);
  }
}

/**
 * Parses a CSV or TSV string and converts it into an array of objects.
 * Each object represents a row with keys corresponding to the headers.
 *
 * @param {string} data - The CSV or TSV string to parse.
 * @param {string} separator - The separator used in the file (`,` for CSV, `\t` for TSV).
 * @returns {Array<Object>} An array of objects where each object represents a row from the file.
 */
function parseData(data, separator) {
  const lines = data.trim().split("\n").map(line => line.split(separator));

  // Extract headers and normalize to lowercase
  const headers = lines.shift().map(header => header.trim().toLowerCase());

  // Map each row to an object with keys corresponding to headers
  return lines.map(line => {
    const row = {};
    headers.forEach((header, index) => {
      row[header] = line[index] ? line[index].trim() : null; // Trim values and handle undefined
    });

    // Convert specific fields to appropriate types (if needed)
    if (row.word_count) row.word_count = parseInt(row.word_count, 10);
    if (row.Answer) row.Answer = row.Answer.toLowerCase() === "true";
    return row;
  });
}

/**
 * Loads stimuli from a given URL and parses the content based on file type (CSV or TSV).
 *
 * @param {string} url - The URL of the file containing the stimuli.
 * @returns {Array} An array of parsed stimuli objects.
 */
function loadStimuli(url) {
  const fileExtension = url.split('.').pop().toLowerCase(); // Get file extension (csv or tsv)
  
  // Fetch the content of the file
  const data = fetchURLContentSync(url);

  // Determine the separator based on file type
  let separator;
  if (fileExtension === 'csv') {
    separator = ','; // CSV files use commas
  } else if (fileExtension === 'tsv') {
    separator = '\t'; // TSV files use tabs
  } else {
    throw new Error('Unsupported file type. Please provide a CSV or TSV file.');
  }

  // Parse the data using the correct separator
  return parseData(data, separator);
}


/**
 * Shuffles an array in place using a seeded random number generator.
 *
 * @param {Array} array - The array to shuffle.
 * @param {string|number} seed - The seed for the random number generator.
 * @returns {Array} The shuffled array.
 */
function shuffleArray(array, seed) { 
  const rng = new Math.seedrandom(seed);
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// Function to get a random sample from an array
/**
 * Returns a random sample of specified size from the given array.
 *
 * @param {Array} arr - The array to sample from.
 * @param {number} sampleSize - The number of elements to include in the sample.
 * @param {number} seed - The seed for the random number generator to ensure reproducibility.
 * @returns {Array} A random sample of the specified size from the array.
 */
function getRandomSample(arr, sampleSize, seed) {
  const shuffled = shuffleArray(arr, seed);
  return shuffled.slice(0, sampleSize);
}

/**
 * Removes leading and trailing whitespace and quotation marks from a sentence.
 *
 * @param {string} sentence - The sentence to be cleaned.
 * @returns {string} - The cleaned sentence.
 */
function cleanSentence(sentence) {
  return sentence.trim().replace(/^["']+|["']+$/g, '');
}


/**
 * Prepares a sample of stimuli, fillers for a participant.
 *
 * @param {string} participantID - The ID of the participant.
 * @param {Array} experimentalList - The list of experimental stimuli.
 * @param {Array} fillers - The list of filler items.
 * @returns {Array} - The prepared and shuffled sample including stimuli, fillers
 *
 * @throws {Error} If any of the data files fail to load, if filler selection results in empty data,
 *                 if the complete sample is empty after combining data, or if the shuffled sample is empty.
 */
function prepareSample(participantID, experimentalList1, experimentalList2) {
  try {

    // Validate loaded data
    if (!experimentalList || !fillers) {
      throw new Error('One or more data files failed to load.');
    }

    // Tag each data type and clean sentences
    const taggedStimuli = experimentalList1.map(item => ({
      ...item,
      sentence: cleanSentence(item.sentence),
      data_type: 'exp-1'
    }));
    const taggedFillers = experimentalList2.map(item => ({
      ...item,
      sentence: cleanSentence(item.sentence),
      data_type: 'exp-2'
    }));
    

    // console.log('Tagged Stimuli:', taggedStimuli.map(item => item.sentence));
    // console.log('Tagged Fillers:', taggedFillers.map(item => item.sentence));
    
    // Reserve one question for the last position
    // const questionIndex = taggedStimuli.findIndex(item => item.question && item.question !== '-');
    // const lastQuestion = questionIndex !== -1 ? taggedStimuli.splice(questionIndex, 1)[0] : null;
 
    // console.table(taggedStimuli.map(item => ({
    //   sentence: item.sentence,
    //   question: item.question,
    //   data_type: item.data_type
    // })));
    

    // Combine remaining tagged stimuli, fillers
    const completeSample = taggedStimuli.concat(taggedFillers);
    // console.log('Complete Sample:', completeSample.map(item => item.sentence));
    if (completeSample.length === 0) {
      throw new Error('Complete sample is empty after combining data.');
    }

    // Shuffle the complete sample
    let shuffledSample = shuffleArray(completeSample, participantID);
    // console.log('Shuffled Sample:', shuffledSample.map(item => item.sentence));
    if (!shuffledSample || shuffledSample.length === 0) {
      throw new Error('Shuffled sample is empty.');
    }

    // Add the reserved question to the end
    // shuffledSample.push(lastQuestion);

    // Add sent_presentation_order to keep track of the presentation order
    shuffledSample = shuffledSample.map((item, index) => ({
      ...item,
      sent_presentation_order: index + 1
    }));
    // console.log('shuffled Sample:', shuffledSample);

    return shuffledSample;
  } catch (error) {
    console.error('Error in prepareSample:', error.message);
  
    return [];
  }
}





//################################### FUNCTIONS FOR CREATING SCREENS ###################################

/**
 * Creates a welcome screen for the experiment.
 *
 * @returns {Object} An object containing the configuration for the welcome screen.
 * @property {string} type - The type of jsPsych plugin to use.
 * @property {string} stimulus - The HTML content to display on the welcome screen.
 * @property {string} choices - The keys that can be pressed to continue.
 */
function createWelcomeScreen() {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
      <div class="experiment-container justified">
        <img src="images/UPC_logo.png" alt="University Logo" class="logo">
        
        <h2>Human Reading Comprehension and AI Processing</h2>

        <div style="text-align: center;">
          Welcome to this experiment! <br><br>
        </div>

        <p>You’re about to participate in a study that explores how humans understand language.
          This experiment requires your <strong>full attention</strong>. <br><br>

          Please find a quiet place where you can concentrate <strong>without interruptions</strong>. Make sure to turn off any distractions, such as your phone, the TV, or music players, before you begin.<br><br>

          The task must be completed using a <strong>computer</strong>. Please do not use a phone, tablet, or any other mobile device.<br><br>

          You're <strong>only</strong> allowed to <strong>participate once</strong>. Multiple submissions will be excluded from the analysis.<br><br>
        </p>

        <p class="prompt">Press <strong>ENTER</strong> to continue.</p>
      </div>
    `,
    choices: ["Enter"]
  };
}



/** 
 * Creates an interactive consent screen with a required checkbox, 
 * so the participant must click before continuing.
 * 
 * @returns {Object} A jsPsych trial configuration for the consent form.
 */
function createConsentScreen() {
  return {
    type: jsPsychSurveyMultiChoice,
    questions: [
      {
        prompt: `
          <div class="experiment-container justified" style="padding: 40px 60px; max-width: 800px; margin: 50px auto;">
            
            <div style="text-align: center;">
              <img src="images/UPC_logo.png" alt="University Logo" class="logo">
              <h3>RESEARCH PARTICIPATION CONSENT FORM</h3>
              <h6>Laboratoire de Linguistique Formelle</h6>
            </div>

            <p>
              After having read the "Information letter regarding participation in a study" describing the research procedures, particularly the list of categories of personal data processed within the framework of the study and the description of its implementation conditions,
            </p>

            <p>
              <strong>Do you consent to participate in this research conducted by <em>NUSBAUMER Nina</em> as part of her thesis at Université Paris Cité</strong>, for the realization of a study on reading comprehension among human participants?
            </p>

            <p>
              Note: No directly identifying data concerning you will appear in the produced thesis.
            </p>
          </div>
        `,
        options: ['Yes, I consent'],
        required: true,
        horizontal: false
      }
    ],
    button_label: 'Continue',
    on_load: function() {
      const checkBoxContainer = document.querySelector('.jspsych-survey-multi-choice-option');
      if (checkBoxContainer) {
        checkBoxContainer.style.display = "flex";
        checkBoxContainer.style.justifyContent = "center";
        checkBoxContainer.style.marginTop = "5px"; // Keep it close to the content
      }
    }
  };
}


function generate(length = 6) {
  const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789$!)(=+@?'; 
  let captcha = '';

  const imageDiv = document.getElementById('image');
  if (!imageDiv) return;

  // Clear previous content
  imageDiv.innerHTML = '';
  imageDiv.style.backgroundColor = '#333';
  imageDiv.style.padding = '12px 16px';
  imageDiv.style.userSelect = 'none';
  imageDiv.style.display = 'flex';
  imageDiv.style.justifyContent = 'center';
  imageDiv.style.alignItems = 'center';
  imageDiv.style.position = 'relative'; // for overlay line

  // Add CAPTCHA characters
  for (let i = 0; i < length; i++) {
    const char = characters[Math.floor(Math.random() * characters.length)];
    captcha += char;

    const span = document.createElement('span');
    span.textContent = char;

    const rotation = (Math.random() * 50 - 25).toFixed(1);
    const offset = Math.floor(Math.random() * 10 - 5);

    span.style.transform = `rotate(${rotation}deg)`;
    span.style.display = 'inline-block';
    span.style.margin = '0 2px';
    span.style.fontSize = `${24 + Math.floor(Math.random() * 8)}px`;
    span.style.position = 'relative';
    span.style.top = `${offset}px`;
    span.style.fontFamily = 'monospace';

    const r = 200 + Math.floor(Math.random() * 55);
    const g = 200 + Math.floor(Math.random() * 55);
    const b = 200 + Math.floor(Math.random() * 55);
    span.style.color = `rgb(${r},${g},${b})`;

    imageDiv.appendChild(span);
  }

  // Draw a straight overlay line across the CAPTCHA
  const line = document.createElement('div');
  line.style.position = 'absolute';
  line.style.top = '50%'; // vertical center
  line.style.left = '0';
  line.style.width = '100%';
  line.style.height = '2px';
  line.style.backgroundColor = 'white';
  line.style.opacity = '0.6';
  line.style.transform = 'rotate(-5deg)'; // slight slant
  imageDiv.appendChild(line);

  // Store the correct code in the hidden #key element
  const keyElem = document.getElementById('key');
  if (keyElem) keyElem.textContent = captcha;
}




function createCaptchaScreen() {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
      <div id="captcha-container" class="experiment-container centered">
        <p>Please enter the code shown below to continue:</p>
        <div id="image" class="inline" selectable="false"></div>
        <input type="text" id="submit" placeholder="Enter code" />
        <div class="inline">
          <button type="button" id="refresh-btn"><i class="fas fa-sync"></i> Refresh</button>
        </div>
        <div style="margin-top:10px;">
          <button type="button" id="continue-btn">Continue</button>
        </div>
        <p id="key" style="display:none;"></p>
      </div>
    `,
    choices: "NO_KEYS",  // prevent keyboard from advancing
    on_load: function() {
      const display = jsPsych.getDisplayElement();
      generate(); // generate captcha

      const refreshBtn = display.querySelector("#refresh-btn");
      const inputField = display.querySelector("#submit");
      const continueBtn = display.querySelector("#continue-btn");
      const keyElem = display.querySelector("#key");

      refreshBtn.addEventListener("click", () => {
        generate();
        inputField.value = "";
      });

      continueBtn.addEventListener("click", () => {
        const userInput = inputField.value.trim();
        const correctCode = keyElem.textContent.trim();

        if (userInput === correctCode) {
          jsPsych.finishTrial({ captcha_correct: true });
        } else {
          alert("Incorrect code. Please try again or refresh.");
          inputField.value = "";
        }
      });
    }
  };
}




/**
 * Creates a demographic screen for collecting participant information.
 *
 * @param {string} participantID - The unique identifier for the participant.
 * @returns {object} - A jsPsych survey HTML form object configured for demographic data collection.
 *
 * The form includes the following fields:
 * - Age (mandatory)
 * - Native Language (mandatory)
 * - Native Language 2 (optional)
 * - Native Language 3 (optional)
 * - Birth Country (mandatory)
 * - Country where you lived the longest (mandatory)
 * - Gender (optional)
 *
 * The gender field includes the following options:
 * - Male
 * - Female
 * - Other
 * - Prefer not to say
 *
 * The returned object includes the participantID in the data property.
 */
function createDemographicScreen(participantID) {
  const genderOptions = `
    <option value="male">Male</option>
    <option value="female">Female</option>
    <option value="non_binary">Non-binary</option>
    <option value="transgender">Transgender</option>
    <option value="other">Other</option>
    <option value="prefer_not_to_say">Prefer not to say</option>
  `;

  const educationOptions = `
    <option value="no_formal_education">No formal education</option>
    <option value="primary_education">Primary education</option>
    <option value="secondary_education">Secondary education</option>
    <option value="vocational_qualification">Vocational qualification</option>
    <option value="bachelors_degree">Bachelor's degree</option>
    <option value="masters_degree">Master's degree</option>
    <option value="doctoral_degree">Doctoral degree</option>
    <option value="other">Other</option>
  `;

  return {
    type: jsPsychSurveyHtmlForm,
    preamble: `
      <div class="experiment-container justified" style="padding: 40px 50px; max-width: 800px; margin: 50px auto;">
        <h2 style="text-align: center;">Demographic Information</h2>
        <p>Please fill in the following information. Fields marked as mandatory must be completed.</p>
      </div>
    `,
    html: `
      <div class="experiment-container justified" style="padding: 20px 40px; max-width: 800px; margin: 20px auto;">
        <input type="hidden" name="participantID" value="${participantID}">

        <p><label for="age">Age (mandatory):</label><br>
        <input name="age" type="text" pattern="\\d*" required></p>

        <p><label for="nativeLanguage">Native Language (mandatory):</label><br>
        <input name="nativeLanguage" type="text" required></p>

        <p><label for="nativeLanguage2">Native Language 2 (optional):</label><br>
        <input name="nativeLanguage2" type="text"></p>

        <p><label for="nativeLanguage3">Native Language 3 (optional):</label><br>
        <input name="nativeLanguage3" type="text"></p>

        <p><label for="birthCountry">Birth Country (mandatory):</label><br>
        <input name="birthCountry" type="text" required></p>

        <p><label for="longestCountry">Country where you lived the longest (mandatory):</label><br>
        <input name="longestCountry" type="text" required></p>

        <p><label for="gender">Gender:</label><br>
        <select name="gender" required>
          <option value="">Select...</option>
          ${genderOptions}
        </select></p>

        <p><label for="education">Validated Education Level (mandatory):</label><br>
        <select name="education" required>
          <option value="">Select...</option>
          ${educationOptions}
        </select></p>

        <p style="margin-top: 20px;">By continuing, I also declare on my honor that I have never been diagnosed with reading disorders (such as dyslexia) or cognitive problems affecting reading.</p>
      </div>
    `,
    data: {
      task: 'demographics',
      participantID: participantID
    }
  };
}


function createGeneralInstructionsScreen() {
  const instructionSteps = [
    {
      instruction: `
        <div class="experiment-container justified">
          <h2>General Instructions</h2>

          <p>
            This experiment consists of two tasks: a <strong>reading comprehension task</strong> and a <strong>memory test</strong>. 
          </p>
          
          <p>
          In the first part, you will read several sentences, one word at a time, and answer a comprehension question if one follows. 
          This task will take approximately <strong>${window.timeOfExperiments.reading} minutes</strong>.<br><br>
          
          In the second part, you will <strong>evaluate the correctness</strong> of simple <strong>math equations</strong> while <strong>memorizing letters</strong> which will appear in between.
          This section will take approximately <strong>${window.timeOfExperiments.memory} minutes</strong>.
          </p>

          <p>
            Please make sure you are in a <strong>quiet environment</strong> and have a <strong>stable internet connection</strong> before you begin.
          </p>

          <p> 
            Take your time, stay engaged, and enjoy the challenge. Your attentive participation makes the results meaningful!
          </p>

           <p class="prompt">Press <strong>SPACE</strong> to continue.</p>
        </div>
      `,
      choices: [" "]
    }
  ];

  // const timeline = instructionSteps.map(step => ({
  //   type: jsPsychHtmlKeyboardResponse,
  //   stimulus: step.instruction,
  //   choices: step.choices
  // }));

  // return { timeline };

  // Return an array of trial objects
  return instructionSteps.map(step => ({
    type: jsPsychHtmlKeyboardResponse,
    stimulus: step.instruction,
    choices: step.choices
  }));
}


function lemmatize(word) {
  // console.log("Lemmatizing word:", word);
  const rules = {
    // plurals
    '(\\w+)ies$': '$1y',
    '(\\w+)ves$': '$1f',
    '(\\w+)men$': '$1man',

    // plural noun or 3rd person singular verb
    '(\\w+)s$': '$1',

    // verb endings
    '(\\w+)ing$': '$1',
    '(\\w+)ed$': '$1',
  };

  for (const [pattern, replacement] of Object.entries(rules)) {
    const regex = new RegExp(pattern);
    if (regex.test(word)) {
      // console.log(`Applied rule: ${pattern} -> ${replacement}`);
      return word.replace(regex, replacement);
    }
  }

  return word;
}



function createGeneralInstructionsLoop(relevant_words) {
  const maxAttempts = 3;
  let attempt = 1;

  return {
    timeline: [
      ...createGeneralInstructionsScreen(),
      {
        type: jsPsychSurveyText,
        preamble: `<div class="experiment-container centered">
                      <h2>Instruction Check</h2>
                      Please enter at least 2 words that describe the study (comma-separated).
                  </div>`,
        questions: [
          { prompt: "Enter single words, separated by commas:",
            rows: 3, 
            columns: 50,
            required: true,
            placeholder: "Example: apple, river, eat"
          }
        ],
        on_start: (trial) => { trial.data = { attempt }; },
        on_finish: function(data) {
          const attemptNumber = data.attempt || attempt;
          const response = data.response.Q0 || "";
          const words = response.split(",")
                                .map(w => w.trim().toLowerCase())
                                .filter(w => w.length > 0)
                                .map(w => lemmatize(w));
          const uniqueWords = [...new Set(words)]; // only count unique matches
          const matches = uniqueWords.filter(w => relevant_words.includes(w)).length;

          // Save to demographics
          jsPsych.data.addProperties({ [`instructionCheck${attemptNumber}`]: words.join(", ") });

          data.matches = matches;
          data.attemptNumber = attemptNumber;

          // console.log(`Attempt ${attemptNumber}:`, words, "Unique matches:", matches);
        }
      }
    ],
    loop_function: function(data) {
      const lastTrial = data.values().slice(-1)[0];
      const matches = lastTrial.matches || 0;

      if (matches >= 2) return false; // passed
      else if (attempt < maxAttempts) {
        attempt++;
        alert("Please read the instructions carefully and try again.");
        return true; // retry
      } else {
        // mark failure for conditional exit trial
        jsPsych.data.addProperties({ failedInstructionCheck: true });
        return false; // exit loop
      }
    }
  };
}

// Exit trial shown only if participant failed all attempts
// const exitTrial = {
//   type: jsPsychHtmlButtonResponse,
//   stimulus: `
//     <div class="experiment-container centered">
//       <h2>Thank you for your interest.</h2>
//       <p>You did not provide an adequate description after 3 attempts. You can return your submission now.</p>
//     </div>
//   `,
//   choices: ["Exit"],
//   conditional_function: () => {
//     const last = jsPsych.data.get().last(1).values()[0];
//     return last.failedInstructionCheck === true;
//   },
//   on_finish: () => jsPsych.endExperiment()
// };

const exitTrial = {
  timeline: [
    {
      type: jsPsychHtmlButtonResponse,
      stimulus: `
        <div class="experiment-container centered">
          <h2>Thank you for your interest.</h2>
          <p>You did not provide an adequate description after 3 attempts. You can return your submission now.</p>
        </div>
      `,
      choices: ["Exit"],
      on_finish: () => jsPsych.endExperiment()
    }
  ],
  conditional_function: function() {
    const failed = jsPsych.data.get().last(1).values()[0]?.failedInstructionCheck === true;
    // console.log("Conditional check — failedInstructionCheck:", failed);
    return failed; // Only show if true
  }
};



/**
 * Creates an instructions screen for a self-paced reading task.
 * 
 * This function generates a series of instruction screens that guide the participant
 * through the task. The instructions include details on how to proceed through the 
 * sentences, how to anwser questions, and the criteria for participation validation.
 * 
 * @returns {Object} An object containing the jsPsych timeline with the instruction steps.
 */
function createReadingInstructionsScreen() {
  const instructionSteps = [
    {
      instruction: `
        <div class="experiment-container centered">
          <h2>Reading Task</h2>
          <p class="prompt">Press <strong>ENTER</strong> to begin.</p>
        </div>`,
      choices: ["Enter"]
    },
    {
      instruction: `
        <div class="experiment-container justified">
          <h2>Instructions</h2>
          <p>
            You will now read a series of sentences and answer a simple question about some of them. The sentences will appear <strong>one word at a time</strong>.
            Press the <strong>SPACE bar</strong> to reveal each new word. When you reach the end of a sentence, press <strong>SPACE</strong> again to move on to the next one.
          </p>
          <p>
          You <strong>cannot go back</strong> to previous words, so read each sentence <strong>carefully and naturally</strong> at a pace that feels normal to you.
          Avoid rushing or making long pauses. If you need a short break, take it once the sentence has fully disappeared.
          </p>
          <p>
            Keeping your finger on the <strong>SPACE bar</strong> often helps maintain a natural rhythm while reading.
          </p>
         
          <p class="prompt">Press <strong>SPACE</strong> to continue.</p>
        </div>`,
      choices: [" "]
    },
    {
      instruction: `
        <div class="experiment-container justified">
          <p>
            Some sentences will sound completely normal, while others might feel a bit tangled. 
            For instance, how does this sentence read?
          </p>

          <blockquote>
            The black cat that the boy fed chases the mouse.
          </blockquote>

          <p>
            Rather easy, right? But what if we wanted to convey that the boy who fed the cat had been bitten by a dog? 
            A grammatically correct yet very unusual sentence would be:
          </p>

          <blockquote>
            The black cat that the boy that the dog bit fed chases the mouse.
          </blockquote>

          <p>
            Tricky, isn’t it? Just stay focused and do your best to understand each sentence.
          </p>

           <p class="prompt">Press <strong>SPACE</strong> to continue.</p>
        </div>`,
      choices: [" "]
    },
    {
      instruction: `
        <div class="experiment-container justified">
          <p>
            Sentences will be regularly followed by a quick <strong>question</strong> to check your understanding.
          </p>

          <p>To answer, press:</p>

          <div class="key-instructions">
            <div class="key-box">
              <span class="key">${window.responses.n.toUpperCase()}</span>
              <span>if the statement is <strong>False</strong></span>
            </div>
            <div class="key-box">
              <span class="key">${window.responses.y.toUpperCase()}</span>
              <span>if the statement is <strong>True</strong></span>
            </div>
          </div>

          <p>
            Your goal is to read for <strong>comprehension</strong> in order to score <strong>80% accuracy</strong> or higher on these questions. 
            This level indicates that you're understanding what you're reading. No need to worry — if you read for comprehension, the questions will be easy to answer.
          </p>

           <p class="prompt">Press <strong>SPACE</strong> to continue.</p>
        </div>`,
      choices: [" "]
    },
    {
      instruction: `
        <div class="experiment-container justified">
          <h2>Practice Phase</h2>
          <p>The experiment will begin with a few <strong>practice examples</strong> to help you get familiar with the procedure.</p>
          <p>Your answers in this phase <strong>won’t count</strong> toward your comprehension score.</p>

          <div style="text-align: center;">
            Keep your fingers on <span class="key">${window.responses.n.toUpperCase()}</span> and <span class="key">${window.responses.y.toUpperCase()}</span> and your thumbs on the <strong>SPACE bar</strong>.
          </div>

          <p class="prompt">Press <strong>ENTER</strong> to begin.</p>
        </div>`,
      choices: ["Enter"]
    }
  ];

  const timeline = instructionSteps.map(step => ({
    type: jsPsychHtmlKeyboardResponse,
    stimulus: step.instruction,
    choices: step.choices
  }));

  return { timeline };
}



/**
 * Creates the title screen for the experiment phase.
 * 
 * This function returns an object configured for the jsPsychHtmlKeyboardResponse plugin,
 * which displays a title screen with instructions for the experiment phase. The screen
 * prompts the user to press the "Enter" key to begin the experiment.
 * 
 * @returns {Object} An object containing the configuration for the jsPsychHtmlKeyboardResponse plugin.
 */
// TODO: add "Additionally, you’ll get a quick feedback when your answer is incorrect." 

function createExperimentTitleScreen() {

  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
     <div class="experiment-container justified">
        <h2>Experiment Phase</h2>

        <p>
          Now that you're familiar with the task, let's begin! Read at your own pace, and remember to <strong>read for comprehension</strong>.
        </p>

        <p>
          From now on, the <strong>question answering</strong> progression bar above will let you know how well you’re doing.
        </p>

        <p>
          To receive your compensation, make sure to click the <strong>Return to Prolific</strong> button at the very end of the experiment.
        </p>

        <div style="text-align: center;">Ready?</div>

        <p class="prompt">
          Press <strong>ENTER</strong> to continue.
        </p>
      </div>`,
    choices: ["Enter"]
  };
}


function createBreakScreen() {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: '',
    on_start: function () {
      const scores = computeAccuracy(participantID);

      // Validate and set global values
      globalPrecision = typeof scores.precision === 'number' ? scores.precision : 0;
      globalRecall = typeof scores.recall === 'number' ? scores.recall : 0;
      globalAccuracy = typeof scores.accuracy === 'number' ? scores.accuracy : 0;

      if (scores.precision === undefined || scores.recall === undefined || scores.accuracy === undefined) {
        console.warn('Missing precision or recall scores for participant:', participantID);
      }

      // Store in jsPsych data
      jsPsych.data.addDataToLastTrial({
        precision: globalPrecision,
        recall: globalRecall,
        accuracy: globalAccuracy
      });
     
      let message = `<h2 style="text-align: center;">You correctly answered ${(globalAccuracy * 100).toFixed(0)}% of the questions.</h2>
      <p class="prompt"> When you're ready to continue, <br>
      press <strong>ENTER</strong> to start the memory test.</p>`;
      // if (globalAccuracy >= 0.8) {
      //   message += `<p style="text-align: center;">Well done! The reading task is complete. <br><br> 
      //   Remember to stay focused during the next part of the experiment as your great results only make sense with the memory test results.<br><br> 
        
      //   To validate your participation, you need to return to Prolific by pressing the button on the last page.<br><br>

      //   When you're ready to continue, press <span class="highlight">ENTER</span> to start the memory test.</p>`;

      // } else if (globalAccuracy < 0.8 && globalAccuracy >= 0.7) {
      //   message += `<p style="text-align: center;">Thank you for your effort. You did not quite meet the required threshold for the comprehension task, but we still want to compensate your time. Please pay attention in the last section to get your compensation.  <br><br>  

      //   To validate your participation, you need to return to Prolific by pressing the button on the last page.<br><br>

      //   When you're ready to continue, press <span class="highlight">ENTER</span> to start the memory test.<br><br> 

      //  </p>`;
      // }
      // else {
      //   message += `<p style="text-align: center;">Thank you for your time. Unfortunately, you did not meet the required threshold for comprehension task. You can exit the experiment now. </p>`;
      //   // TODO: Add a way to end the experiment here and redirect to a "not qualified" Prolific page.
      // };

      this.stimulus = `
        <div class="experiment-container centered">
          ${message}
        </div>
      `;
    },
    choices: ["Enter"],
  };
}


// var attentionCheck1 = {
//   type: jsPsychHtmlButtonResponse,
//   stimulus: `
//     <div class="experiment-container justified">
//       <h2>Instructions</h2>
//       <p>
//         The test you're about to take is very simple. When asked for the statement you must select "The experiment is about correcting sentences". This is an attention check.
//       </p>

//       <p class="prompt"><strong>Which statement best describes what you just read?</strong></p>

//       <div class="button-grid">
//         <button class="jspsych-btn" data-choice-index="0">The experiment is about writing paragraphs.</button>
//         <button class="jspsych-btn" data-choice-index="1">The experiment is about correcting sentences.</button>
//         <button class="jspsych-btn" data-choice-index="2">The experiment is about reading comprehension.</button>
//         <button class="jspsych-btn" data-choice-index="3">The experiment is about image classification.</button>
//       </div>
//     </div>
//   `,
//   choices: [], // empty because we handle clicks manually
//   on_load: function() {
//     const buttons = document.querySelectorAll('.button-grid .jspsych-btn');
//     buttons.forEach(button => {
//       button.addEventListener('click', () => {
//         const index = parseInt(button.getAttribute('data-choice-index'));
//         const result = (index === 1) ? "Passed" : "Failed"; // index 1 = correct
//         jsPsych.finishTrial({ 
//           response: index,
//           attentionCheck1: result
//         });
//       });
//     });
//   }
// };

var attentionCheck1 = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `
    <div class="experiment-container justified">
      <h2>Instructions</h2>
      <p>
        The test you're about to take is very simple. Simply press the <strong>Y key</strong> on your keyboard to continue the experiment. This is an attention check. 
      </p>
      <p>Based on the instructions you just read, which key should you press to continue?</p><br><br>

      <p class="prompt">Press another key than <strong>SPACE</strong> to continue.</p>
    </div>
  `,
  choices: ["y", " "],
  data: {
    task: "attention_check_1"
  },
  on_finish: function (data) {
    // participant passes only if they press the Y key
    data.attentionCheck1 = (data.response === "y") ? "Passed" : "Failed";
  }
};


var attentionCheck2 = {
  type: jsPsychHtmlKeyboardResponse,
  stimulus: `
    <div class="experiment-container justified">
      <h2>Practice Phase - Part 2</h2>
      <p>
        In this test, you will simply press the <strong>V key</strong> on your keyboard to continue the experiment. This is an attention check. 
      </p>
      <p>Based on the instructions you just read, which key should you press to continue?</p><br><br>

      <p class="prompt">Press another key than <strong>SPACE</strong> to continue.</p>
    </div>
  `,
  choices: ["v", " "],
  data: {
    task: "attention_check_2"
  },
  on_finish: function (data) {
    data.attentionCheck2 = (data.response === "v") ? "Passed" : "Failed";
  }
};



function createMemoryInstructionsScreen() {
  const instructionSteps = [
    {
      instruction: `
        <div class="experiment-container centered">
        <h2>Memory test</h2>

         <p class="prompt">Press <strong>ENTER</strong> to continue.</p>
        </div>`,
      choices: ["Enter"]
    },
    {
      instruction: `
        <div class="experiment-container justified">
        <h2>Instructions</h2>
        <p>
          In this task, you will do two things: <strong>evaluate the correctness of math equations</strong> and <strong>memorize the letters</strong> that appear after each item.
        </p>
        <p>
          For the evaluation, read each math equation aloud and press one of the following keys as soon as you can.
        </p>

        <div class="key-instructions">
          <div class="key-box">
            <span class="key">${window.responses.n.toUpperCase()}</span>
            <span>if the equation is <strong>False</strong></span>
          </div>
          <div class="key-box">
            <span class="key">${window.responses.y.toUpperCase()}</span>
            <span>if the equation is <strong>True</strong></span>
          </div>
        </div>

        <p class="prompt">Press <strong>SPACE</strong> to continue.</p>
      </div>`,
      choices: [" "]
    },
    {
      instruction: `
        <div class="experiment-container justified">
        <h2>Practice Phase - Part 1</h2>
        <p>
          This experiment will start with a few practice <strong>equations</strong>. During this practice round, you will be <strong>told if you answered accurately</strong>. During the memory test, there will be <strong>no feedback</strong>.
        </p>
        <p>
          Work <strong>as quickly and accurately</strong> as possible. Take breaks only when directed to do so.
        </p>
        <p>Then, we'll <strong>add the letters</strong> in a second and short practice round.</p>
        <p class="prompt">Press <strong>SPACE</strong> to continue.</p>
      </div>`,
      choices: [" "]
    }
  ];

  const timeline = instructionSteps.map(step => ({
    type: jsPsychHtmlKeyboardResponse,
    stimulus: step.instruction,
    choices: step.choices
  }));

  return {
    timeline: timeline
  };
}

function createReminderScreen() {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
     <div class="experiment-container justified">
        <h2>Reminder</h2>

        <p>
          The key options will no longer be displayed on the screen. To evaluate the correctness of each math equation, you will need to <strong>press one of the following keys</strong>.
        </p>

       <div class="key-instructions">
          <div class="key-box">
            <span class="key">${window.responses.n.toUpperCase()}</span>
            <span>if the equation is <strong>False</strong></span>
          </div>
          <div class="key-box">
            <span class="key">${window.responses.y.toUpperCase()}</span>
            <span>if the equation is <strong>True</strong></span>
          </div>
        </div>
        
        <br>
        <div class="prompt">
         The <strong>SPACE bar will not work</strong> for evaluating the equations.
        </div>
        <br>

        <p class="prompt"> Press <strong>SPACE</strong> to continue. </p>
      </div>`,
    choices: [" "]
  };
}

// Feedback
function createDifficultyScreen() {
  return {
      type: jsPsychHtmlKeyboardResponse,
        stimulus: `
          <div class="experiment-container centered" style="margin-top: 100px;">
            <p class="question-text">How did you find the experiment?</p>

            <div style="height: 60px;"></div>

            <div class="key-instructions">
              <div class="key-box">
                <span class="key">S</span>
                <span><em>Easy</em></span>
              </div>
              <div class="key-box">
                <span class="key">H</span>
                <span><em>Moderate</em></span>
              </div>
              <div class="key-box">
                <span class="key">L</span>
                <span><em>Difficult</em></span>
              </div>
            </div>
          </div>
        `,
      choices: ['s', 'h', 'l'],
      data: { question: 'difficulty' },
      on_finish: function(data) {
        // Convert key to readable label
        const labels = { s: 'Easy', h: 'Moderate', l: 'Difficult' };
        // jsPsych stores key_press as either numeric code or lowercase letter depending on version
        const key = data.response || data.key_press;
        const letter = typeof key === 'number' ? jsPsych.pluginAPI.convertKeyCodeToKeyCharacter(key) : key;
        data.response = labels[letter] || '';
      }
  };
}

function createReadingStrategyFeedback(maxChars = 200) {
  return {
    type: jsPsychSurveyHtmlForm,
    preamble: `
      <div class="experiment-container centered">
        <h2>Reading Strategy</h2>
        <p>Please describe the strategy you used to read the sentences. </p>
      </div>
    `,
    html: `
      <div style="text-align:left; max-width:600px; margin:auto;">
        <p><strong>Which of the following best describes how you approached the reading task?</strong></p>

        <label style="display:block; margin-bottom:6px;">
          <input type="radio" name="reading_strategy" value="I focused on understanding the meaning.">
          I focused on understanding the meaning.
        </label>

        <label style="display:block; margin-bottom:6px;">
          <input type="radio" name="reading_strategy" value="I tried to memorize the words or phrases.">
          I tried to memorize the words or phrases.
        </label>

        <label style="display:block; margin-bottom:6px;">
          <input type="radio" name="reading_strategy" value="other">
          I used another strategy (please describe below):
        </label>

        <textarea 
          name="other_strategy" 
          id="other_strategy_reading" 
          rows="3" 
          cols="50" 
          maxlength="${maxChars}" 
          placeholder="Describe your strategy here... (Max ${maxChars} characters)"
          style="display:none; margin-top:8px; width:100%;"
        ></textarea>

        <div style="text-align:center; margin-top:20px;">
          <button id="continue-btn-reading" class="jspsych-btn">Continue</button>
        </div>
      </div>
    `,
    on_load: function() {
      // Hide jsPsych's default continue button (in case it appears)
      const defaultBtn = document.querySelector('.jspsych-btn[type="submit"], #jspsych-html-form-next');
      if (defaultBtn) defaultBtn.style.display = 'none';

      const radios = document.querySelectorAll('input[name="reading_strategy"]');
      const textarea = document.getElementById('other_strategy_reading');
      const btn = document.getElementById('continue-btn-reading');

      // Show/hide textarea dynamically
      radios.forEach(radio => {
        radio.addEventListener('change', () => {
          textarea.style.display = radio.value === 'other' ? 'block' : 'none';
          if (radio.value !== 'other') textarea.value = '';
        });
      });

      // Handle Continue click
      btn.addEventListener('click', event => {
        event.preventDefault();

        const selected = [...radios].find(r => r.checked);
        if (!selected) {
          alert('Please select one option before continuing.');
          return;
        }

        if (selected.value === 'other' && textarea.value.trim().length === 0) {
          alert('Please describe your other strategy before continuing.');
          return;
        }

        // Save the text directly if "other" selected
        const finalResponse = selected.value === 'other'
          ? textarea.value.trim()
          : selected.value;

        jsPsych.finishTrial({
          responses: {
            reading_strategy: finalResponse
          },
          reading_strategy: finalResponse,
          question: 'reading_strategy'
        });
      });
    }
  };
}




function createMemoryStrategyFeedback(maxChars = 200) {
  return {
    type: jsPsychSurveyHtmlForm,
    preamble: `
      <div class="experiment-container centered">
        <h2>Memory Strategy</h2>
        <p>Please describe how you approached the memory task.</p>
      </div>
    `,
    html: `
      <div style="text-align:left; max-width:600px; margin:auto;">
        <p><strong>Which of the following best describes how you completed the memory task?</strong></p>
        
        <label style="display:block; margin-bottom:6px;">
          <input type="radio" name="memory_strategy" value="I relied only on my memory.">
          I relied only on my memory.
        </label>

        <label style="display:block; margin-bottom:6px;">
          <input type="radio" name="memory_strategy" value="I sometimes had to take notes to help remember items.">
          I sometimes had to take notes to help remember items.
        </label>

        <label style="display:block; margin-bottom:6px;">
          <input type="radio" name="memory_strategy" value="other">
          I used another strategy (please describe below):
        </label>

        <textarea 
          name="other_strategy" 
          id="other_strategy" 
          rows="3" 
          cols="50" 
          maxlength="${maxChars}" 
          placeholder="Describe your strategy here... (Max ${maxChars} characters)"
          style="display:none; margin-top:8px; width:100%;"
        ></textarea>

        <div style="text-align:center; margin-top:20px;">
          <button id="continue-btn" class="jspsych-btn">Continue</button>
        </div>
      </div>
    `,
    on_load: function() {
      // Hide jsPsych's default continue button (if rendered)
      const defaultBtn = document.querySelector('.jspsych-btn[type="submit"], #jspsych-html-form-next');
      if (defaultBtn) defaultBtn.style.display = 'none';

      const radios = document.querySelectorAll('input[name="memory_strategy"]');
      const textarea = document.getElementById('other_strategy');
      const btn = document.getElementById('continue-btn');

      // Show/hide textarea when “other” selected
      radios.forEach(radio => {
        radio.addEventListener('change', () => {
          textarea.style.display = radio.value === 'other' ? 'block' : 'none';
          if (radio.value !== 'other') textarea.value = '';
        });
      });

      // Custom continue logic
      btn.addEventListener('click', event => {
        event.preventDefault();

        const selected = [...radios].find(r => r.checked);
        if (!selected) {
          alert('Please select one option before continuing.');
          return;
        }

        if (selected.value === 'other' && textarea.value.trim().length === 0) {
          alert('Please describe your other strategy before continuing.');
          return;
        }

        const response = selected.value === 'other'
          ? `Other: ${textarea.value.trim()}`
          : selected.value;

        jsPsych.finishTrial({
          responses: {
            memory_strategy: selected.value,
            other_strategy: textarea.value.trim()
          },
          note_taking_confession: response,
          question: 'memory_strategy'
        });
      });
    }
  };
}




function createStudyPurposeScreen(maxChars = 200) {
  return {
    type: jsPsychSurveyText,
    preamble: `
      <div class="experiment-container centered">
        <h2>Study Purpose</h2>
        <p>Please share your thoughts about the study. (Max ${maxChars} characters)</p>
      </div>
    `,
    questions: [
      { prompt: "What do you think the study was about?", rows: 3, columns: 50, required: true }
    ],
    on_load: () => {
      const input = document.querySelector('.jspsych-survey-text-response');
      if (input) input.setAttribute('maxlength', maxChars);
    },
    data: { question: 'study_purpose' }
  };
}





/**
 * Creates a debrief screen for the jsPsych experiment.
 *
 * @returns {Object} An object representing the debrief screen configuration for jsPsychHtmlKeyboardResponse.
 */
function createDebriefScreen() {
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
      <div class="experiment-container justified">
        <h2 class="centered">Aim of the study</h2>

        <p>
          In this study, we are interested in measuring whether the length of dependencies between words in a sentence increases the reading time.
          For example, we expect longer reading times in a sentence like <i>EXAMPLE 2</i> compared to <i>EXAMPLE 1</i> because the number of elements to keep in memory between the subject <i>cat</i> and the verb <i>meows</i> increases.
        </p>

        <div class="example-block">
          <p><i>EXAMPLE 1:</i> The <b>cat</b> in the garden usually <b>meows</b> at night.</p>
          <p><i>EXAMPLE 2:</i> The <b>cat</b> that was living with the man who was ill usually <b>meows</b> at night.</p>
        </div>

        <p>
          You certainly noticed that some sentences did not appear very natural. Although grammatically correct, these sentences, like in <i>EXAMPLE 3</i>, are more complex and difficult to process for humans (hence being rarely used compared to their equivalent like in <i>EXAMPLE 4</i>). They are part of the experiment to test the limits of human processing capacity.
        </p>

        <div class="example-block">
          <p><i>EXAMPLE 3:</i> The cat that the dog that the girl looks for chased escaped.</p>
          <p><i>EXAMPLE 4:</i> The girl looks for the dog that chased the cat that escaped.</p>
        </div>

        <p>
          These measures will then serve to constrain language models to process language more like humans.
        </p>

        <p class="prompt">
          Press <strong>ENTER</strong> to proceed to the final page of the experiment and <span class="highlight">validate</span> your participation.
        </p>
      </div>

    `,
    choices: ["Enter"]
    };
}


/**
 * Displays the end screen after the experiment is completed.
 * 
 * This function clears the existing content on the jsPsych display element
 * and creates an end screen with a thank you message, a confirmation message
 * that the data has been saved, and a button to return to Prolific.
 * 
 * The return button redirects the participant to the Prolific submission
 * completion URL.
 */
function displayEndScreen() {
  // Clear existing content
  jsPsych.getDisplayElement().innerHTML = '';

  // Create container
  const endScreen = document.createElement('div');
  endScreen.className = 'experiment-container centered';

  // Add thank you message
  const thankYou = document.createElement('h1');
  thankYou.textContent = 'Thank you for participating!';
  endScreen.appendChild(thankYou);

  // Add message
  const message = document.createElement('p');
  message.textContent = 'To validate your participation, please click the button below to return to Prolific.';
  endScreen.appendChild(message);

  // Add return button
  const returnButton = document.createElement('button');
  returnButton.textContent = 'Return to Prolific';
  returnButton.className = 'prolific-button'; 
  returnButton.onclick = function() {
    window.location.href = 'https://app.prolific.com/submissions/complete?cc=CYBNLZ2K'; 
  };
  endScreen.appendChild(returnButton);

  // Append to jsPsych display element
  jsPsych.getDisplayElement().appendChild(endScreen);
}



/**
 * Displays an error screen to the user.
 * 
 * This function clears the existing content on the jsPsych display element
 * and replaces it with an error screen containing a message indicating that
 * something went wrong and that there was an issue saving the user's data.
 * 
 */
function displayErrorScreen() {
  // Clear existing content
  jsPsych.getDisplayElement().innerHTML = '';

  // Create container
  const errorScreen = document.createElement('div');
  errorScreen.className = 'experiment-container centered';

  // Add error message
  const errorMessage = document.createElement('h1');
  errorMessage.textContent = 'Oops! Something went wrong.';
  errorScreen.appendChild(errorMessage);

  // Add explanatory message
  const message = document.createElement('p');
  message.textContent = 'We encountered an issue saving your data. ' +
                        'Please contact the researcher if you believe this is an error. ' +
                        'Otherwise, please return your submission. Thank you for your time and interest!';
  errorScreen.appendChild(message);

  // Append to jsPsych display element
  jsPsych.getDisplayElement().appendChild(errorScreen);
}





//################################### FUNCTIONS FOR HANDLING TRAINING AND EXPERIMENT TRIALS ###################################

// Define training items
const trainingItems = [

  { sentence: "The patient visited the clinic.", data_type: 'training_item', structure: 'baseline', sentID_in_dataset: "7000", question: '-', answer: '-'},
  { sentence: "The beautiful tiger that had a fur that shimmered in sunlight ran to the river.", data_type: 'training_item', structure: 'nested_subject', sentID_in_dataset: "7001", question: 'Is the tiger ugly?', answer: 'FALSE'},
  { sentence: "The talented chef who is experienced quickly prepares the soup.", data_type: 'training_item', structure: 'standard_subject', sentID_in_dataset: "7002", question: 'Is the chef inexperienced?', answer: 'FALSE' }, 
  { sentence: "The kid saw the police officer who was riding her motocycle.", data_type: 'training_item', structure: 'other', sentID_in_dataset: "7004", question: '-', answer: '-'},
  { sentence: "The cat is eating some chewy dog food with its friend.", data_type: 'training_item', structure: 'baseline', sentID_in_dataset: "7003", question: 'Is the cat eating dog food?', answer: 'TRUE' }
];


/**
 * Creates the training phase for the self-paced reading task.
 * 
 * This function generates an array of training trials, where each trial consists of:
 * - Displaying the underlines of the whole sentence before displaying the first word.
 * - Displaying each word in the sentence one by one.
 * - Asking a comprehension question after the sentence (if applicable). 
 * @returns {Array} An array of training trials for the self-paced reading task.
 */
function createTrainingPhase() {
  const trainingTrials = [];

  trainingItems.forEach((stimulus, stimulusIndex) => {
    const words = stimulus.sentence.split(" ");
    let displayedWords = new Array(words.length).fill("_____");

    // Display the underlines of the whole sentence before displaying the first word
    trainingTrials.push({
      type: jsPsychHtmlKeyboardResponse,
      stimulus: displayedWords.map((w, i) => 
      `<div style="display: inline-block; text-align: center; margin: 0 5px; margin-top: 250px;">
        <br>
        <span style="font-size: ${window.fontSize};">${"_".repeat(words[i].length)}</span>
      </div>`
      ).join(""),
      choices: [" "],
      data: {
        task: 'underline_display',
        participantID: participantID,
        setID: '-',
        sentID_in_set: '-',
        sentID_in_dataset: stimulus.sentID_in_dataset,
        sent_presentation_order: '-',
        wordID: '-',
        word: '-',
        nsubj: '-',
        nsubj_i: '-',
        root: '-',
        root_i: '-',
        root_length: '-',
        root_zipf: '-',
        dep_length: '-',
        tag: stimulus.data_type,
        sentence_structure: '-',
        tense: '-',
        theme: '-',
        numerosity: '-',
        num_words: '-',
        question: '-',
        answer: '-',
        dataset: stimulus.dataset
      }
    });
    

    words.forEach((word, index) => {
      displayedWords[index] = word;

      // Construct the HTML for the current word
      let displayHTML = `
        <div style="margin-top: 250px;">
        ${displayedWords.map((w, i) => 
        `<div style="display: inline-block; text-align: center; margin: 0 5px;">
          <span style="visibility: ${i === index ? 'visible' : 'hidden'}; font-size: ${window.fontSize};">${words[i]}</span><br>
          <span style="font-size: ${window.fontSize};">${"_".repeat(words[i].length)}</span>
        </div>`
      ).join("")}
      </div>
      `;

      
      trainingTrials.push({
        type: jsPsychHtmlKeyboardResponse,
        stimulus: displayHTML,
        choices: [" "],
        data: {
          task: 'training',
          participantID: participantID,
          setID: stimulus.set_number,
          sentID_in_set: stimulus.sentID_in_set,
          sentID_in_dataset: stimulus.sentID_in_dataset,
          sent_presentation_order: '-',
          wordIndex: index,
          word: words[index],
          nsubj: '-',
          nsubj_i: '-',
          root: '-',
          root_i: '-',
          root_length: '-',
          root_zipf: '-',
          dep_length: '-',
          tag: '-',
          sentence_structure: '-',
          tense: '-',
          theme: '-',
          numerosity: '-',
          num_words: '-',
          question: stimulus.question,
          answer: stimulus.answer,
          dataset: '-'
        },
      });
    });

    // Trial for comprehsension question
    if (stimulus.question !== '-') {
      trainingTrials.push({
        type: jsPsychHtmlKeyboardResponse,
        stimulus: askComprehensionQuestion(stimulus.question),
        choices: [window.responses.y, window.responses.n],
        data: {
          task: 'training_comprehension_question',
          participantID: participantID,
          setID: stimulus.set_number,
          sentID_in_set: stimulus.sentID_in_set,
          sentID_in_dataset: stimulus.sentID_in_dataset,
          sent_presentation_order: '-',
          wordID: '-',
          word: '-',
          nsubj: '-',
          nsubj_i: '-',
          root: '-',
          root_i: '-',
          root_length: '-',
          root_zipf: '-',
          dep_length: '-',
          tag: stimulus.data_type,
          sentence_structure: '-',
          tense: '-',
          theme: '-',
          numerosity: '-',
          num_words: '-',
          question: stimulus.question,
          answer: stimulus.answer,
          dataset: '-'
        },
        on_finish: function(data) {
          /// Check if the question is valid
          const hasQuestion = stimulus.question && stimulus.question !== '-';

          if (hasQuestion) {
            // Normalize both response and answer
            const mappedResponse = (data.response === window.responses.y) ? "TRUE" : "FALSE";

            // Determine correctness
            const isCorrect = mappedResponse === stimulus.answer;

            // Store in the data object for later analysis
            data.mapped_response = mappedResponse;
            data.correct_answer = stimulus.answer;
            data.is_correct = isCorrect;

            // console.log(`Participant response: ${mappedResponse}`);
            // console.log(`Correct answer: ${stimulus.answer}`);
            // console.log(`Is correct: ${isCorrect}`);
            }
          }
      });

      // Feedback trial 
      trainingTrials.push({
        type: jsPsychHtmlKeyboardResponse,
        stimulus: function() {
          const lastTrialData = jsPsych.data.get().last(1).values()[0];

          if (lastTrialData.is_correct) {
            return `
              <div style="position: fixed; top: 50%; left: 50%; 
              transform: translate(-50%, -50%); background-color: #f0f0f0; padding: 20px; 
              border: 2px solid #ccc; border-radius: 10px;">
                <p>Correct!</p>
                <p style="color: green;"><strong>${stimulus.sentence}</strong></p>
              </div>`;
          } else if (!lastTrialData.is_correct) {
            return `
              <div style="position: fixed; top: 50%; left: 50%; 
              transform: translate(-50%, -50%); background-color: #f0f0f0; padding: 20px; 
              border: 2px solid #ccc; border-radius: 10px;">
                <p>Incorrect.</p>
                <p style="color: red;"><strong>${stimulus.sentence}</strong></p>
              </div>`;
          } else {
            // Return empty placeholder for other cases
            return '<div></div>'
          }
        },
        choices: function() {
          const lastTrialData = jsPsych.data.get().last(1).values()[0];
          return lastTrialData.anomaly_detected ? [" "] : [" "]; 
        },
        trial_duration: function() {
          const lastTrialData = jsPsych.data.get().last(1).values()[0];
          return lastTrialData.anomaly_detected ? null : null; 
        },
        data: {
          task: 'training_feedback',
          participantID: participantID,
          setID: stimulus.set_number,
          sentID_in_set: stimulus.sentID_in_set,
          sentID_in_dataset: stimulus.sentID_in_dataset,
          sent_presentation_order: '-',
          wordIndex: '-',
          word: '-',
          nsubj: '-',
          nsubj_i: '-',
          root: '-',
          root_i: '-',
          root_length: '-',
          root_zipf: '-',
          dep_length: '-',
          tag: stimulus.data_type,
          sentence_structure: '-',
          tense: '-',
          theme: '-',
          numerosity: '-',
          num_words: '-',
          question: stimulus.question,
          answer: stimulus.answer,
          dataset: '-'
        },
        post_trial_gap: 500 // Delay before the next trial
      })
      };

    
    });

  return trainingTrials;
}


/**
 * Generates a series of trials for a self-paced reading task.
 *
 * @param {Array} stimuli - An array of stimulus objects, each containing a sentence and associated metadata.
 * @param {string} participantID - The ID of the participant.
 * @returns {Array} An array of trial objects for the jsPsych experiment.
 *
 * Each trial object contains:
 * - type: The type of jsPsych plugin to use for the trial.
 * - stimulus: The HTML content to display for the trial.
 * - choices: The keys that the participant can press to respond.
 * - data: An object containing metadata about the trial.
 * - on_finish: (Optional) A function to execute when the trial finishes.
 * - trial_duration: (Optional) The duration of the trial in milliseconds.
 * - post_trial_gap: (Optional) The delay before the next trial in milliseconds.
 */
function generateTrials(stimuli, participantID) {
  const trials = [];

  stimuli.forEach((stimulus, stimulusIndex) => {
    const words = stimulus.sentence.split(" ");
    let displayedWords = new Array(words.length).fill("_____");

    // Display the underlines of the whole sentence before displaying the first word
    trials.push({
      type: jsPsychHtmlKeyboardResponse,
      stimulus: displayedWords.map((w, i) => 
        `<div style="display: inline-block; text-align: center; margin: 0 5px; margin-top: 250px;">
          <br>
          <span style="font-size: ${window.fontSize};">${"_".repeat(words[i].length)}</span>
         </div>`
      ).join(""),
      choices: [" "],
      data: {
        task: 'underline_display',
        participantID: participantID,
        setID: stimulus.set_number,
        sentID_in_set: stimulus.sentid_in_set, //"id" should be small due to conversion formatting
        sentID_in_dataset: stimulus.sentid_in_dataset, //"id" should be small due to conversion formatting
        sent_presentation_order: '-',
        wordID: '-',
        word: '-',
        nsubj: '-',
        nsubj_i: '-',
        root: '-',
        root_i: '-',
        root_length: '-',
        root_zipf: '-',
        dep_length: '-',
        tag: stimulus.data_type || '-',
        sentence_structure: '-',
        tense: '-',
        theme: '-',
        numerosity: '-',
        num_words: '-',
        question: '-',
        answer: '-',
        dataset: stimulus.dataset
      }
    });

    words.forEach((word, index) => {
      displayedWords[index] = word;

      // Construct the HTML for the current word
      let displayHTML = `
        <div style="margin-top: 250px;">
        ${displayedWords.map((w, i) => 
        `<div style="display: inline-block; text-align: center; margin: 0 5px;">
           <span style="visibility: ${i === index ? 'visible' : 'hidden'}; font-size: ${window.fontSize};">${words[i]}</span><br>
           <span style="font-size: ${window.fontSize};">${"_".repeat(words[i].length)}</span>
         </div>`
      ).join("")}
      </div>
      `;

      // console.log('sentence:', stimulus.sentence);
      // console.log('sentence_structure:', stimulus.structure);

      trials.push({
        type: jsPsychHtmlKeyboardResponse,
        stimulus: displayHTML,
        choices: [" "],
        data: {
          task: 'reading',
          participantID: participantID,
          setID: stimulus.set_number,
          sentID_in_set: stimulus.sentid_in_set, //"id" should be small due to conversion formatting
          sentID_in_dataset: stimulus.sentid_in_dataset, //"id" should be small due to conversion formatting
          sent_presentation_order: stimulus.sent_presentation_order,
          wordID: index,
          word: words[index],
          nsubj: stimulus.nsubj,
          nsubj_i: stimulus.nsubj_i,
          root: stimulus.root,
          root_i: stimulus.root_i,
          root_length: stimulus.root_length,
          root_zipf: stimulus.root_zipf,
          dep_length: stimulus.dep_length,
          tag: stimulus.data_type || '-',
          sentence_structure: stimulus.structure,
          tense: stimulus.tense,
          theme: stimulus.theme,
          numerosity: stimulus.numerosity,
          num_words: stimulus.word_count,
          question: stimulus.question,
          answer: stimulus.answer,
          dataset: stimulus.dataset
        },
      });
    });

    // Trial for comprehension question
    if (stimulus.question !== '-') {
      trials.push({
        type: jsPsychHtmlKeyboardResponse,
        stimulus: askComprehensionQuestion(stimulus.question),
        choices: [window.responses.y, window.responses.n],
        data: {
          participantID: participantID,
          // sentenceIndex: stimulusIndex,
          task: 'comprehension_question',
          participantID: participantID,
          setID: stimulus.set_number,
          sentID_in_set: stimulus.sentid_in_set, //"id" should be small due to conversion formatting
          sentID_in_dataset: stimulus.sentid_in_dataset, //"id" should be small due to conversion formatting
          sent_presentation_order: stimulus.sent_presentation_order,
          wordID: '-',
          word: '-',
          nsubj: stimulus.nsubj,
          nsubj_i: stimulus.nsubj_i,
          root: stimulus.root,
          root_i: stimulus.root_i,
          root_length: stimulus.root_length,
          root_zipf: stimulus.root_zipf,
          dep_length: stimulus.dep_length,
          tag: stimulus.data_type,
          sentence_structure: stimulus.structure,
          tense: stimulus.tense,
          theme: stimulus.theme,
          numerosity: stimulus.numerosity,
          num_words: stimulus.word_count,
          question: stimulus.question,
          answer: stimulus.answer,
          dataset: stimulus.dataset
        },
        on_finish: function(data) {
          // console.log("true answer: ", data.answer);
          // console.log("response: ", data.response);

          const hasQuestion = data.question !== '-';
          // const isTrue = data.answer === "TRUE" ? true : false;
          data.response = (data.response === window.responses.y) ? "TRUE" : "FALSE"; // map response from key to "TRUE"/"FALSE"
          // console.log("mapped response: ", data.response);
          const isCorrect = data.response === data.answer; // did the participant answer correctly?

          // console.log("isCorrect:", isCorrect);
          

          updateQuestionScoreBar(hasQuestion, isCorrect);
        }
      })
      };



  });

  return trials;
}





//################################### FUNCTIONS FOR HANDLING QUESTION ANSWERING TASK ###################################

/**
 * Creates the layout for the self-paced reading task.
 * 
 * This function performs the following tasks:
 * 1. Creates a container for the recall progress bar if it does not already exist.
 * 2. Creates a container for jsPsych's content if it does not already exist.
 * 
 * The recall progress bar is positioned at the top of the page and displays the recall percentage.
 * The jsPsych content container is appended to the body of the document.
 */
function createLayout() {
  // Create container for the bar
  if (!document.getElementById('accuracy-bar')) {
    const barContainer = document.createElement('div');
    barContainer.id = 'accuracy-container';
    barContainer.innerHTML = `
      <div style="position:fixed;top:10px;width:100%;text-align:center;">
        <progress id="accuracy-bar" value="0" max="100" style="width:80%;"></progress>
        <div id="accuracy-label">Accuracy: 0%</div>
      </div>`;
    document.body.appendChild(barContainer);
  }

  // Create container for jsPsych’s content
  if (!document.getElementById('jspsych-content')) {
    const jsPsychDiv = document.createElement('div');
    jsPsychDiv.id = 'jspsych-content';
    document.body.appendChild(jsPsychDiv);
  }
}



function askComprehensionQuestion(question) {
  return `
    <div class="experiment-container centered">
      <p>${question}</p><br><br>
      
      <div class="key-instructions" style="justify-content: center; gap: 80px;">
        <div class="key-box">
          <span class="key">${window.responses.n.toUpperCase()}</span>
          <span>No</span>
        </div>
        <div class="key-box">
          <span class="key">${window.responses.y.toUpperCase()}</span>
          <span>Yes</span>
        </div>
      </div>
    </div>
  `;
}



function updateQuestionScoreBar(hasQuestion, isCorrect) {
  if (hasQuestion) {
    if (isCorrect) {
      correctAnswers++;
    } else {
      wrongAnswers++;
    }
  }

  // console.log("")
  // console.log("correctAnswers:", correctAnswers);
  // console.log("wrongAnswers:", wrongAnswers);

  // Calculate accuracy
  const totalQuestions = correctAnswers + wrongAnswers;
  // console.log("Total Questions:", totalQuestions);
  const accuracy = totalQuestions === 0 ? 0 : (correctAnswers / totalQuestions) * 100;
  // console.log("accuracy:", accuracy);

  // Update the progress bar directly
  const accuracyBar = document.getElementById("accuracy-bar");
  const accuracyLabel = document.getElementById("accuracy-label");

  if (accuracyBar && accuracyLabel) {
    accuracyBar.value = accuracy; // Update the value of the progress bar
    accuracyLabel.textContent = `Question answering score: ${accuracy.toFixed(0)}%`;
  } else {
    console.error("Element with ID 'accuracy-bar' not found!");
  }
}



/**
 * Computes the precision and accuracy for comprehension question trials of a given participant.
 *
 * @param {string} participantID - The ID of the participant whose data is being analyzed.
 * @returns {Object} An object containing the precision, recall and accuracy values.
 */
function computeAccuracy(participantID) {
  // Retrieve all comprehension_question trials for the participant
  const questionData = jsPsych.data.get()
    .filter({ participantID: participantID, task: 'comprehension_question' })
    .values();

  // Initialize counters
  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;
  let trueNegatives = 0;
  
  // Iterate through each comprehension_question trial
  questionData.forEach(trial => {
    if (trial.answer === "TRUE" && trial.response === "TRUE") {
      truePositives += 1;
    } else if (trial.answer === "FALSE" && trial.response === "TRUE") {
      falsePositives += 1;
    } else if (trial.answer === "TRUE" && trial.response === "FALSE") {
      falseNegatives += 1;
    } else if (trial.answer === "FALSE" && trial.response === "FALSE") {
      trueNegatives += 1;
    }
    
  });
  
  // Calculate precision, recall, and accuracy
  const precision = (truePositives + falsePositives) === 0 ? 0 : (truePositives / (truePositives + falsePositives));
  const recall = (truePositives + falseNegatives) === 0 ? 0 : (truePositives / (truePositives + falseNegatives));
  const accuracy = (truePositives + falseNegatives) === 0 ? 0 : (truePositives + trueNegatives) / (truePositives + trueNegatives + falsePositives + falseNegatives);

 
  // console.log('True Positives (Correct TRUE answer):', truePositives);
  // console.log('False Positives (Incorrect TRUE answer):', falsePositives);
  // console.log('False Negatives (Incorrect FALSE answer):', falseNegatives);
  // console.log('True Negatives (Correct FALSE answer):', trueNegatives);
  // console.log('Precision:', precision);
  // console.log('Recall:', recall);
  // console.log('Accuracy:', accuracy);
      
  return {
    precision: precision || 0,
    recall: recall || 0,
    accuracy: accuracy || 0
  };
}



//################################### FUNCTIONS FOR SAVING DATA ###################################
/* Envoyer les données au serveur
     @name: un nom de fichier (optionnel). 
       Attention, il ne doit comporter que des caractères alphanumériques ou le tiret (-).  
       jsPsych crée parfois des noms de fichier comportant d'autres caractères, et cela pose alors problème.
     @data: les données à transférer.
       Au format CSV, structuré (sera converti en JSON), ou audio_base64.
*/

/**
 * Saves data to a specified server endpoint.
 *
 * @param {string} filename - The name of the file to save the data as.
 * @param {string} data - The data to be saved, in CSV or JSON format.
 * @returns {Promise<void>} A promise that resolves when the data is successfully saved, or rejects with an error if the save fails.
 */
function saveData(filename, data) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', "https://gazouilloire.llf-paris.fr/jspsych-record-nn01/write_data.php", true);

    const formData = new FormData();
    formData.append("filename", filename);
    formData.append("csv", data); // 'csv' or 'json'

    xhr.onload = function () {
      if (xhr.status === 200) {
        console.log('Data successfully saved.');
        resolve();
      } else {
        console.error('Failed to save data.');
        reject(new Error('Failed to save data.'));
      }
    };

    xhr.onerror = function () {
      console.error('Error while sending data.');
      reject(new Error('Error while sending data.'));
    };

    xhr.send(formData);
  });
}



