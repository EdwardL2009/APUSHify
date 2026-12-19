import { Category } from '../types';

export interface DefaultNote {
  title: string;
  content: string;
  unit: string;
  category: Category;
}

export const DEFAULT_NOTES: DefaultNote[] = [
  {
    title: 'Unit 1: Contact, Indigenous Societies, and the Columbian Exchange (1491–1607)',
    unit: '1',
    category: 'Other',
    content:
      'Native American societies developed diverse, complex cultures adapted to their environments (Pueblo irrigation in the Southwest, Great Plains mobile bison hunting, Iroquois matrilineal agricultural villages in the Northeast). European expansion was driven by the search for wealth, status, and spreading Christianity. The Columbian Exchange transformed the Americas, Europe, and West Africa through crops, livestock, and deadly pathogens like smallpox that devastated indigenous populations. Spanish colonization introduced the encomienda system to extract Native labor, later supplemented by enslaved African labor via the transatlantic slave trade. Debates such as the Valladolid Debate (Bartolomé de las Casas vs. Juan Ginés de Sepúlveda) questioned the treatment of Native peoples.',
  },
  {
    title: 'Unit 2: Colonial Development and Mercantilism (1607–1754)',
    unit: '2',
    category: 'Domestic Policy',
    content:
      'European powers pursued distinct colonial strategies: Spain focused on extraction and conversion; France and the Netherlands emphasized fur trade and Native alliances; Britain pursued permanent settler agriculture. British colonies developed distinct regions: New England (Puritan towns, mixed economy, shipbuilding), Middle Colonies (grain exports, religious and ethnic diversity), and Chesapeake/Southern Colonies (tobacco, rice, indigo plantation labor). Transatlantic trade operated under Mercantilism and the Navigation Acts. Bacon’s Rebellion (1676) exposed class tensions in Virginia and accelerated the shift from indentured servitude to racialized African chattel slavery. The First Great Awakening fostered shared colonial religious identity.',
  },
  {
    title: 'Unit 3: The American Revolution and Early Republic (1754–1800)',
    unit: '3',
    category: 'Acts',
    content:
      'The Seven Years’ War (French and Indian War) ended salutary neglect, leading Britain to enact the Proclamation of 1763 and revenue measures (Sugar, Stamp, Townshend, and Coercive/Intolerable Acts). Colonial resistance united through the Sons of Liberty, Committees of Correspondence, Thomas Paine’s "Common Sense" (1776), and Thomas Jefferson’s Declaration of Independence (1776). After victory in the Revolutionary War, the weak Articles of Confederation struggled with taxation and Shays’ Rebellion. The 1787 Constitutional Convention created federalism, separation of powers, the Great Compromise, and the Three-Fifths Compromise. Washington’s administration and the rivalry between Hamilton’s Federalists and Jefferson’s Democratic-Republicans forged the first party system.',
  },
  {
    title: 'Unit 4: Market Revolution and Jacksonian Democracy (1800–1848)',
    unit: '4',
    category: 'Domestic Policy',
    content:
      'Jefferson’s Louisiana Purchase (1803) doubled US territory, while Marbury v. Madison (1803) established judicial review under Chief Justice John Marshall. The War of 1812 spurred economic nationalism and Henry Clay’s American System. The Market Revolution integrated regional economies via canals (Erie Canal), steamboats, railroads, and the telegraph, reshaping work and gender roles (Lowell mills, cult of domesticity). Jacksonian Democracy expanded white male suffrage, battled the Second Bank of the United States, confronted South Carolina in the Nullification Crisis (1832–1833), and enforced the Indian Removal Act (Trail of Tears). The Second Great Awakening energized temperance, abolitionism (Frederick Douglass, William Lloyd Garrison), and women’s rights (Seneca Falls Convention, 1848).',
  },
  {
    title: 'Unit 5: Manifest Destiny, Civil War, and Reconstruction (1844–1877)',
    unit: '5',
    category: 'Foreign Policy',
    content:
      'Manifest Destiny drove expansion into Oregon and Texas and sparked the Mexican-American War (Treaty of Guadalupe Hidalgo, 1848). Territorial growth reignited sectional conflict over slavery: Compromise of 1850, Fugitive Slave Act, Kansas-Nebraska Act ("Bleeding Kansas"), and Dred Scott v. Sandford (1857). Lincoln’s 1860 election triggered Southern secession and the Civil War (1861–1865). The Emancipation Proclamation (1863) redefined Union war aims. Reconstruction (1865–1877) enacted the 13th, 14th, and 15th Amendments and the Freedmen’s Bureau, but white Southern resistance, sharecropping, and the Compromise of 1877 ended federal protection and ushered in Jim Crow segregation.',
  },
  {
    title: 'Unit 6: The Gilded Age, Industrialization, and the West (1865–1898)',
    unit: '6',
    category: 'Acts',
    content:
      'Transcontinental railroads and technological innovation fueled rapid industrialization led by Andrew Carnegie (vertical integration in steel) and John D. Rockefeller (horizontal integration in oil), defended through Social Darwinism and the Gospel of Wealth. Industrial workers formed the Knights of Labor and AFL, clashing in the Great Railroad Strike, Haymarket Affair, Homestead Strike, and Pullman Strike. "New Immigrants" from Southern and Eastern Europe crowded urban tenements while facing nativism and the Chinese Exclusion Act (1882). Westward settlement displaced Plains tribes via the Dawes Severalty Act (1887) and Wounded Knee. Agrarian discontent fueled the Populist Party and William Jennings Bryan’s "Cross of Gold" campaign.',
  },
  {
    title: 'Unit 7: Imperialism, Progressivism, World Wars, and the New Deal (1890–1945)',
    unit: '7',
    category: 'Acts',
    content:
      'US overseas expansion accelerated with the Spanish-American War (1898), Open Door Policy, and Roosevelt Corollary. At home, Progressives used muckraking journalism, the Sherman and Clayton Antitrust Acts, and the 16th–19th Amendments to curb corporate and political corruption. After entering World War I in 1917, the US rejected the Treaty of Versailles and experienced the consumer culture, Harlem Renaissance, and Red Scare of the 1920s. The 1929 crash sparked the Great Depression; FDR’s New Deal (Relief, Recovery, Reform—FDIC, SEC, Social Security, Wagner Act) permanently expanded federal responsibility for economic welfare. US mobilization in World War II ended the Depression and established American global superpower status.',
  },
  {
    title: 'Unit 8: The Cold War and Civil Rights (1945–1980)',
    unit: '8',
    category: 'Foreign Policy',
    content:
      'Containment shaped US Cold War policy through the Truman Doctrine, Marshall Plan, NATO, Korean War, Cuban Missile Crisis, and Vietnam War. Suburbanization, the GI Bill, and Baby Boom transformed postwar society alongside McCarthyism. The Civil Rights Movement dismantled legal segregation via Brown v. Board of Education (1954), Montgomery Bus Boycott, Sit-ins, Civil Rights Act of 1964, and Voting Rights Act of 1965, led by figures such as Martin Luther King Jr., Rosa Parks, and Malcolm X. LBJ’s Great Society created Medicare, Medicaid, and antipoverty programs. The 1970s saw détente, environmental legislation (EPA), Watergate, stagflation, and expanding rights movements (feminism, AIM, stonewall).',
  },
  {
    title: 'Unit 9: Conservatism and the Modern Era (1980–Present)',
    unit: '9',
    category: 'Domestic Policy',
    content:
      'Ronald Reagan’s 1980 election ushered in modern conservatism centered on supply-side tax cuts (Reaganomics), deregulation, and Cold War military buildup leading to the end of the Soviet Union (1991). The 1990s and 2000s brought digital technology, NAFTA, and expanding globalization alongside shifting demographics from Sunbelt migration and the 1965 Immigration Act. After the September 11, 2001 attacks, US policy shifted to the War on Terror, the USA PATRIOT Act, and wars in Afghanistan and Iraq. Recent decades feature debates over the 2008 financial crisis, the Affordable Care Act, climate policy, and political polarization.',
  },
];
