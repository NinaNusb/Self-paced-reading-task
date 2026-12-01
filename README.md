This repo contains the code to collect self-paced reading times and working memory scores on an online server.
The collected data is part of an open-source dataset **StructuralCost** published at EMNLP 2026.



To use it:
- add your data to the folder (in data/)
- create a dedicated folder for each experiment list on an online server (make sure to change the first number in ``experiment.js`` if you're using the same process as us)
- link it to a server that will store the results

The project is based on the following files:
- the experiment runs from ``experiment.htlm``
- it is set up in ``experiment.js``
- all necessary functions are defined in ``helpers.js``
- the span task calls a separate file ``span-task.js``
- the preprocessing folder helps creating the experiment lists

The experiment comprises several steps (e.g. instructions, training phase, experiment phase, operation span task, debrief) as well as several validity checks (e.g. instruction test, comprehension questions...). Everything is detailed in the appendix of the paper.


If you find this work useful, please cite:
>> Nina Nusbaumer, Iria de-Dios-Flores, Corentin Bel, Christophe Pallier, Guillaume Wisniewski, and Benoit Crabbé. 2026. 
StructuralCost: A controlled reading time dataset for modeling human sentence processing difficulty. 
In Findings of the Association for Computational Linguistics: EMNLP 2026, pages 28874–28888, Budapest, Hungary. Association for Computational Linguistics.
