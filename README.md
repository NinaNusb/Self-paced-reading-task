
# Self-Paced Reading Task Experiment

This repo contains the code to collect **self-paced reading times** and **working memory scores** online using **Prolific platform** (but is easily configurable and adaptable to different datasets and platforms). 
Additionally, this experiment includes a span task to get working memory scores for each participant, which has also been adapted from Titus von der Malsburg's [original work](https://github.com/tmalsburg/py-span-task) - See von der Malsburg, T. (2015). Py-Span-Task -- A software for testing working memory span. doi: 10.5281/zenodo.18238

To use it:
- add the experiment list to the ``data/`` folder 
- create a dedicated folder for each experiment list on an online server
- link it to a server that will store the results

⚠️ If you're using the same process as us, make sure to change:
- the experiment list number in ``experiment.js`` (assignedList)
- the validation code for Prolific in ``helpers.js``

The project is based on the following files:
- the experiment runs from ``experiment.html``
- it is set up in ``experiment.js``
- all necessary functions are defined in ``helpers.js``
- the span task calls a separate file ``span-task.js``
- the preprocessing folder helps creating the experiment lists

The experiment comprises several steps (e.g. instructions, training phase, experiment phase, operation span task, debrief) as well as several validity checks (e.g. instruction test, comprehension questions...). Everything is detailed in the appendix of the [paper](10.18653/2026.findings-emnlp.1360).



The collected data is part of an open-source dataset [**StructuralCost**](https://doi.org/10.34847/nkl.7c467lyv) published at EMNLP 2026.



If you find this work useful, please cite:
>> Nina Nusbaumer, Iria de-Dios-Flores, Corentin Bel, Christophe Pallier, Guillaume Wisniewski, and Benoit Crabbé. 2026. 
StructuralCost: A controlled reading time dataset for modeling human sentence processing difficulty. 
In Findings of the Association for Computational Linguistics: EMNLP 2026, pages 28874–28888, Budapest, Hungary. Association for Computational Linguistics.
